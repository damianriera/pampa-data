"""Find Greenhouse, Lever, Ashby and Workable board names in the Common Crawl URL index.

Usage: python3 seed_from_common_crawl.py CC-MAIN-2026-47 cluster.idx out.json
cluster.idx comes from https://data.commoncrawl.org/cc-index/collections/<crawl>/indexes/cluster.idx
(index.commoncrawl.org was unreachable from the cloud environment, so this reads the CDX blocks with range requests).
Lever blocks CCBot since 2025, so Lever names came from CC-MAIN-2024-10. The candidates are then checked by a
refresh run; data/companies.json keeps boards that answered (Workable: only boards with jobs).
"""
import sys, bisect, gzip, json, re, urllib.request, collections
crawl = sys.argv[1]; idx = sys.argv[2]; out = sys.argv[3]
keys=[];meta=[]
for line in open(idx):
    k, f, off, ln, _ = line.rstrip('\n').split('\t')
    keys.append(k.split(' ')[0]); meta.append((f,int(off),int(ln)))
prefixes = {
 'greenhouse': ['io,greenhouse,boards)/','io,greenhouse,job-boards)/'],
 'lever': ['co,lever,jobs)/'],
 'ashby': ['com,ashbyhq,jobs)/'],
 'workable': ['com,workable,apply)/'],
}
slugs = collections.defaultdict(collections.Counter)
base=f'https://data.commoncrawl.org/cc-index/collections/{crawl}/indexes/'
for ats, ps in prefixes.items():
    for p in ps:
        lo = max(0, bisect.bisect_left(keys, p)-1)
        hi = bisect.bisect_left(keys, p+'\x7f')
        for i in range(lo, hi):
            f,off,ln = meta[i]
            req=urllib.request.Request(base+f, headers={'Range':f'bytes={off}-{off+ln-1}'})
            for attempt in range(5):
                try:
                    data=gzip.decompress(urllib.request.urlopen(req, timeout=60).read()); break
                except Exception as e:
                    print('retry',e,file=sys.stderr)
            for row in data.decode('utf-8','replace').splitlines():
                key = row.split(' ',1)[0]
                if not key.startswith(p): continue
                path = key[len(p):]
                m = re.match(r'([a-z0-9][a-z0-9._-]*)', path)
                if not m: continue
                s = m.group(1)
                if s in ('embed','robots.txt','favicon.ico','api','assets','static','v1','sitemap.xml'): continue
                slugs[ats][s]+=1
res={a:sorted(c) for a,c in slugs.items()}
json.dump(res, open(out,'w'))
print({a:len(v) for a,v in res.items()})
