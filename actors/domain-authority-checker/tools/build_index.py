#!/usr/bin/env python3
"""Builds the Domain Authority Checker lookup index from a Common Crawl domain-level web graph release.

Run it once per quarterly release (a few days after Common Crawl announces it on https://commoncrawl.org/web-graphs):

    pip install duckdb
    python3 tools/build_index.py --release cc-main-2026-sep-oct-nov --workdir /tmp/cc
    APIFY_TOKEN=... python3 tools/build_index.py --release cc-main-2026-sep-oct-nov --workdir /tmp/cc --upload

Inputs (open data, https://data.commoncrawl.org, Common Crawl terms of use):
  <release>-domain-ranks.txt.gz     harmonic centrality and PageRank per domain (about 2.5 GiB)
  <release>-domain-vertices.txt.gz  id, reversed domain, number of hosts (about 1 GiB)
  <release>-domain-edges.txt.gz     from_id, to_id: one edge per linking domain pair (about 6.6 GiB)

Output: 16384 gzipped TSV shards keyed by the first 14 bits of md5(domain) (shard-09843), plus a META record.
Each line: domain, harmonic centrality rank, harmonic centrality, PageRank rank, PageRank, hosts, referring domains.
Needs about 12 GB of disk and 8 GB of RAM; takes 20 to 40 minutes on 4 CPUs.
"""

import argparse
import gzip
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

BASE = 'https://data.commoncrawl.org/projects/hyperlinkgraph'
STORE_NAME = 'domain-authority-index'
STORE_NAME_PATH = 'pampa-data~domain-authority-index'
# 2^14 = 16384 shards of about 90 KB: small enough that a lookup reads little, few enough that a rebuild
# costs under $1 in key-value store writes ($0.05 per 1,000).
SHARD_BITS = 14
SHARD_EXPR = f"(('0x' || substr(md5(domain), 1, 4))::INTEGER >> {16 - SHARD_BITS})"
COLUMNS = ['domain', 'hcPos', 'hcVal', 'prPos', 'prVal', 'hosts', 'refDomains']


def latest_release():
    """Newest web graph release named on Common Crawl's web graph page, for example cc-main-2026-sep-oct-nov."""
    import re
    months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split()
    with urllib.request.urlopen('https://commoncrawl.org/web-graphs', timeout=60) as res:
        html = res.read().decode('utf-8', 'replace')
    names = set(re.findall(r'cc-main-(\d{4})-([a-z]{3})-([a-z]{3})-([a-z]{3})', html))
    if not names:
        raise SystemExit('No web graph release found on https://commoncrawl.org/web-graphs')
    y, a, b, c = max(names, key=lambda n: (int(n[0]), months.index(n[3]) if n[3] in months else -1))
    return f'cc-main-{y}-{a}-{b}-{c}'


def current_release(token):
    """Release name in the uploaded META record, or None."""
    try:
        store = api('GET', f'/key-value-stores/{STORE_NAME_PATH}', token)
        sid = store['data']['id']
        return api('GET', f'/key-value-stores/{sid}/records/META', token).get('release')
    except Exception:  # noqa: BLE001 - no store or no META yet
        return None


def download(release, workdir):
    paths = {}
    for kind in ('ranks', 'vertices', 'edges'):
        name = f'{release}-domain-{kind}.txt.gz'
        path = os.path.join(workdir, name)
        paths[kind] = path
        if os.path.exists(path + '.done'):
            continue
        url = f'{BASE}/{release}/domain/{name}'
        print(f'Downloading {url}', flush=True)
        subprocess.run(['curl', '-sS', '--fail', '--retry', '8', '-C', '-', '-o', path, url], check=True)
        open(path + '.done', 'w').close()
    return paths


def build(paths, outdir, min_ref_domains, threads, memory, reuse_db=False):
    import duckdb

    con = duckdb.connect(os.path.join(os.path.dirname(outdir), 'build.duckdb'))
    con.execute(f"SET threads={threads}; SET memory_limit='{memory}'; SET preserve_insertion_order=false;")
    t0 = time.time()
    tables = {r[0] for r in con.execute('SHOW TABLES').fetchall()}
    if not (reuse_db and 'idx' in tables):
        prepare(con, paths, t0)
    total = con.execute('SELECT count(*) FROM ranks').fetchone()[0]
    return write_shards(con, outdir, min_ref_domains, total, t0)


def prepare(con, paths, t0):

    print('Counting referring domains from the edges file...', flush=True)
    con.execute(f"""
        CREATE OR REPLACE TABLE indeg AS
        SELECT t AS id, count(*)::UINTEGER AS rd
        FROM read_csv('{paths['edges']}', delim='\t', header=false, columns={{'f': 'UINTEGER', 't': 'UINTEGER'}})
        GROUP BY t
    """)
    print(f'  {con.execute("SELECT count(*) FROM indeg").fetchone()[0]:,} domains with links ({time.time() - t0:.0f}s)', flush=True)

    con.execute(f"""
        CREATE OR REPLACE TABLE vert AS
        SELECT * FROM read_csv('{paths['vertices']}', delim='\t', header=false,
                               columns={{'id': 'UINTEGER', 'rev': 'VARCHAR', 'hosts': 'UINTEGER'}}, quote='', escape='')
    """)
    con.execute(f"""
        CREATE OR REPLACE TABLE ranks AS
        SELECT * FROM read_csv('{paths['ranks']}', delim='\t', skip=1, header=false, quote='', escape='',
                               columns={{'hcPos': 'UINTEGER', 'hcVal': 'DOUBLE', 'prPos': 'UINTEGER', 'prVal': 'DOUBLE',
                                        'rev': 'VARCHAR', 'hosts': 'UINTEGER'}})
    """)
    print(f'  {con.execute("SELECT count(*) FROM ranks").fetchone()[0]:,} domains in the graph ({time.time() - t0:.0f}s)', flush=True)

    con.execute(f"""
        CREATE OR REPLACE TABLE idx AS
        SELECT array_to_string(list_reverse(string_split(r.rev, '.')), '.') AS domain,
               r.hcPos, r.hcVal, r.prPos, r.prVal, r.hosts, coalesce(i.rd, 0)::UINTEGER AS refDomains
        FROM ranks r JOIN vert v USING (rev) LEFT JOIN indeg i ON i.id = v.id
        WHERE coalesce(i.rd, 0) >= 1
    """)


def write_shards(con, outdir, min_ref_domains, total, t0):
    kept = con.execute(f'SELECT count(*) FROM idx WHERE refDomains >= {min_ref_domains}').fetchone()[0]
    max_rd = con.execute('SELECT max(refDomains) FROM idx').fetchone()[0]
    print(f'  {kept:,} domains kept with at least {min_ref_domains} referring domain(s) ({time.time() - t0:.0f}s)', flush=True)

    tmp = outdir + '.parts'
    shutil.rmtree(tmp, ignore_errors=True)
    shutil.rmtree(outdir, ignore_errors=True)
    con.execute(f"""
        COPY (SELECT domain, hcPos, printf('%.6g', hcVal) AS hcVal, prPos, printf('%.4g', prVal) AS prVal, hosts, refDomains, {SHARD_EXPR} AS shard
              FROM idx WHERE refDomains >= {min_ref_domains} ORDER BY domain)
        TO '{tmp}' (FORMAT CSV, DELIMITER '\t', HEADER false, QUOTE '', PARTITION_BY (shard), COMPRESSION gzip)
    """)
    os.makedirs(outdir, exist_ok=True)
    sizes = 0
    count = 0
    for d in sorted(os.listdir(tmp)):
        shard = d.split('=', 1)[1]
        files = sorted(os.listdir(os.path.join(tmp, d)))
        # Concatenated gzip members are one valid gzip stream; sort lines again in case DuckDB wrote several files.
        lines = []
        for f in files:
            with gzip.open(os.path.join(tmp, d, f), 'rt', encoding='utf-8') as fh:
                lines.extend(l for l in fh if l.strip())
        lines.sort()
        data = gzip.compress(''.join(lines).encode('utf-8'), compresslevel=9, mtime=0)
        with open(os.path.join(outdir, f'shard-{int(shard):05d}'), 'wb') as fh:
            fh.write(data)
        sizes += len(data)
        count += 1
    shutil.rmtree(tmp)
    con.close()
    print(f'  {count} shards, {sizes / 1e6:.0f} MB gzipped ({time.time() - t0:.0f}s)', flush=True)
    return {'totalDomainsInGraph': total, 'domainsInIndex': kept, 'maxRefDomains': max_rd,
            'minRefDomains': min_ref_domains, 'shards': count, 'bytes': sizes}


def api(method, path, token, body=None, content_type='application/json'):
    req = urllib.request.Request(f'https://api.apify.com/v2{path}', data=body, method=method,
                                 headers={'Authorization': f'Bearer {token}', 'Content-Type': content_type})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=120) as res:
                raw = res.read()
                return json.loads(raw) if raw else None
        except Exception as err:  # noqa: BLE001 - retry network and 5xx errors
            status = getattr(err, 'code', None)
            if status and status < 500 and status != 429 or attempt == 5:
                raise
            time.sleep(2 ** attempt)


def upload(outdir, meta, token):
    store = api('POST', f'/key-value-stores?name={STORE_NAME}', token, b'')['data']
    sid = store['id']
    api('PUT', f'/key-value-stores/{sid}', token, json.dumps({'generalAccess': 'ANYONE_WITH_ID_CAN_READ'}).encode())
    names = sorted(os.listdir(outdir))
    print(f'Uploading {len(names)} shards to key-value store {STORE_NAME} ({sid})...', flush=True)

    def put(name):
        with open(os.path.join(outdir, name), 'rb') as fh:
            api('PUT', f'/key-value-stores/{sid}/records/{name}', token, fh.read(), 'application/gzip')

    with ThreadPoolExecutor(16) as pool:
        list(pool.map(put, names))
    # META goes last, so a reader never sees a new release name before all its shards are there.
    api('PUT', f'/key-value-stores/{sid}/records/META', token, json.dumps(meta, indent=2).encode())
    print(f'Done. Store id: {sid}', flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--release', required=True, help='for example cc-main-2026-sep-oct-nov, or "latest"')
    p.add_argument('--skip-if-current', action='store_true',
                   help='exit without work when the uploaded index already has this release (for the scheduled workflow)')
    p.add_argument('--workdir', default='/tmp/cc')
    p.add_argument('--min-ref-domains', type=int, default=2,
                   help='leave out domains with fewer referring domains (keeps the index near 1.4 GB, ~$1/month storage)')
    p.add_argument('--reuse-db', action='store_true', help='reuse the joined table from an earlier run of the same release')
    p.add_argument('--threads', type=int, default=os.cpu_count())
    p.add_argument('--memory', default='8GB')
    p.add_argument('--upload', action='store_true', help='upload the built shards to the Apify key-value store')
    args = p.parse_args()

    if args.release == 'latest':
        args.release = latest_release()
        print(f'Latest release: {args.release}', flush=True)
    token = os.environ.get('APIFY_TOKEN') or os.environ.get('KEY')
    if args.skip_if_current and token and current_release(token) == args.release:
        print(f'The uploaded index already has {args.release}; nothing to do.')
        with open(os.environ.get('GITHUB_OUTPUT', os.devnull), 'a') as fh:
            fh.write('skip=true\n')
        return
    os.makedirs(args.workdir, exist_ok=True)
    outdir = os.path.join(args.workdir, 'shards')
    meta_path = os.path.join(args.workdir, 'META.json')
    if args.upload:
        if not token:
            sys.exit('Set APIFY_TOKEN to upload.')
        with open(meta_path) as fh:
            upload(outdir, json.load(fh), token)
        return

    paths = download(args.release, args.workdir)
    stats = build(paths, outdir, args.min_ref_domains, args.threads, args.memory, args.reuse_db)
    meta = {
        'release': args.release,
        'releaseUrl': f'{BASE}/{args.release}/index.html',
        'builtAt': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'shardBits': SHARD_BITS,
        'columns': COLUMNS,
        **stats,
    }
    with open(meta_path, 'w') as fh:
        json.dump(meta, fh, indent=2)
    print(json.dumps(meta, indent=2))


if __name__ == '__main__':
    main()
