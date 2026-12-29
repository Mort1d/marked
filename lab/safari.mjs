// Drives real Safari through safaridriver: how large can an embedded image be before it is no longer an image?
// node lab/safari.mjs <macOS|iOS> <version>...
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { picture } from './picture.mjs';

const [platform, ...versions] = process.argv.slice(2);
mkdirSync('out', { recursive: true });
const png = picture(840, 480).toString('base64');
const page = v => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${v}</title>
<style>body{font:17px -apple-system,sans-serif;margin:24px;max-width:860px;overflow-wrap:anywhere}img{max-width:100%}</style><div id="out"></div><script src="/lib/${v}.js"></script>`;
createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/lib/')) {
    res.setHeader('content-type', 'text/javascript');
    res.end(readFileSync(`versions/${url.pathname.slice(5)}`));
  } else if (url.pathname === '/doc.md') {
    res.end(`# Trip report\n\nDay one, at the lake:\n\n![The lake](data:image/png;base64,${png})\n\nDay two was **even better**.\n`);
  } else {
    res.setHeader('content-type', 'text/html');
    res.end(page(url.searchParams.get('v')));
  }
}).listen(8123);

const driver = spawn('safaridriver', ['-p', '4455'], { stdio: 'inherit' });
await new Promise(r => setTimeout(r, 3000));
const wd = async(method, path, body) => {
  const r = await fetch(`http://localhost:4455${path}`, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const j = await r.json();
  if (j.value?.error) throw new Error(JSON.stringify(j.value).slice(0, 500));
  return j.value;
};
const caps = platform === 'iOS'
  ? { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceType': 'iPhone' }
  : { browserName: 'Safari' };
const session = await wd('POST', '/session', { capabilities: { alwaysMatch: caps } });
const S = `/session/${session.sessionId}`;
await wd('POST', `${S}/timeouts`, { script: 170000, pageLoad: 60000 });
console.log('browser:', session.capabilities.browserName, session.capabilities.browserVersion, session.capabilities.platformName, session.capabilities['safari:platformVersion'] ?? '');

// runs in the page
const probe = `
const done = arguments[arguments.length - 1];
const run = n => 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'.repeat(Math.ceil(n / 32)).slice(0, n);
const forms = {
  image: d => '# Report\\n\\n![photo](data:image/png;base64,' + d + ')\\n\\nEnd.\\n',
  linkedImage: d => '[![photo](data:image/png;base64,' + d + ')](https://example.com)\\n\\nEnd.\\n',
  googleDocs: d => '![][image1]\\n\\nEnd.\\n\\n[image1]: <data:image/png;base64,' + d + '>\\n',
};
const out = { userAgent: navigator.userAgent, limits: {}, ms: {} };
for (const [k, f] of Object.entries(forms)) {
  const ok = n => { const d = run(n); try { return marked.parse(f(d)).includes('src="data:image/png;base64,' + d + '"'); } catch (e) { return false; } };
  if (ok(2e7)) { out.limits[k] = 'none up to 20000000'; }
  else { let lo = 1000, hi = 2e7; while (hi - lo > 500) { const c = Math.round((lo + hi) / 2); if (ok(c)) lo = c; else hi = c; } out.limits[k] = hi; }
}
for (const n of [100000, 250000, 1000000]) {
  const s = forms.image(run(n)); let best = 1e9;
  for (let i = 0; i < 5; i++) { const t = performance.now(); marked.parse(s); best = Math.min(best, performance.now() - t); }
  out.ms[n] = Math.round(best * 10) / 10;
}
done(out);`;
const results = {};
for (const v of versions) {
  await wd('POST', `${S}/url`, { url: `http://localhost:8123/?v=${v}` });
  results[v] = await wd('POST', `${S}/execute/async`, { script: probe, args: [] });
  console.log(v, JSON.stringify(results[v].limits), JSON.stringify(results[v].ms));
  await wd('POST', `${S}/execute/async`, { script: 'const done = arguments[0]; fetch("/doc.md").then(r => r.text()).then(t => { document.getElementById("out").innerHTML = marked.parse(t); setTimeout(done, 1500); });', args: [] });
  writeFileSync(`out/${platform}-${v}.png`, Buffer.from(await wd('GET', `${S}/screenshot`), 'base64'));
}
writeFileSync(`out/${platform}.json`, JSON.stringify({ capabilities: session.capabilities, embeddedImageCharacters: png.length, results }, null, 2));
console.log('embedded picture in the screenshots:', png.length, 'characters of base64');
await wd('DELETE', S).catch(() => {});
driver.kill();
process.exit(0);
