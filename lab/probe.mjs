// Runs in the page: the smallest embedded image that is lost, and the time to parse a page with one.
export const probe = `
const done = arguments[arguments.length - 1];
const run = n => 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'.repeat(Math.ceil(n / 32)).slice(0, n);
const forms = {
  image: d => '# Report\\n\\n![photo](data:image/png;base64,' + d + ')\\n\\nEnd.\\n',
  linkedImage: d => '[![photo](data:image/png;base64,' + d + ')](https://example.com)\\n\\nEnd.\\n',
  googleDocs: d => '![][image1]\\n\\nEnd.\\n\\n[image1]: <data:image/png;base64,' + d + '>\\n',
};
const out = { userAgent: navigator.userAgent, limits: {}, ms: {} };
for (const [k, f] of Object.entries(forms)) {
  // the output around the image has to be the same as for a small one
  const html = n => { const d = run(n); return marked.parse(f(d)).replaceAll(d, 'DATA'); };
  const small = html(320);
  const ok = n => { try { return html(n) === small; } catch (e) { return false; } };
  if (ok(2e7)) { out.limits[k] = 'none up to 20000000'; }
  else { let lo = 1000, hi = 2e7; while (hi - lo > 500) { const c = Math.round((lo + hi) / 2); if (ok(c)) lo = c; else hi = c; } out.limits[k] = hi; }
}
for (const n of [100000, 250000, 1000000]) {
  const s = forms.image(run(n)); let best = 1e9;
  for (let i = 0; i < 5; i++) { const t = performance.now(); marked.parse(s); best = Math.min(best, performance.now() - t); }
  out.ms[n] = Math.round(best * 10) / 10;
}
done(out);`;
