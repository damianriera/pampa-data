/** Key-value store key for a report: "report-001-example.com-pricing-mobile.html" (allowed chars, unique, short). */
export function reportKey(index, url, device, ext) {
    const u = new URL(url);
    const slug = `${u.hostname}${u.pathname}`.replace(/^www\./, '').replace(/[^a-zA-Z0-9.-]+/g, '-').replace(/-+$/, '').slice(0, 120);
    return `report-${String(index + 1).padStart(3, '0')}-${slug}-${device}.${ext}`;
}
