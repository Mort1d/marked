// Drives real Safari through safaridriver: how large can an embedded image be before it is no longer an image?
// node lab/safari.mjs <macOS|iOS> <version>...
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { picture } from './picture.mjs';
import { probe } from './probe.mjs';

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
// The first launch on a fresh machine can take longer than safaridriver waits.
const start = async tries => {
  try {
    return await wd('POST', '/session', { capabilities: { alwaysMatch: caps } });
  } catch (e) {
    if (tries === 1) throw e;
    console.log('Safari did not start, trying again:', e.message.slice(0, 120));
    await new Promise(r => setTimeout(r, 15000));
    return start(tries - 1);
  }
};
const session = await start(5);
const S = `/session/${session.sessionId}`;
await wd('POST', `${S}/timeouts`, { script: 290000, pageLoad: 60000 });
console.log('browser:', session.capabilities.browserName, session.capabilities.browserVersion, session.capabilities.platformName, session.capabilities['safari:platformVersion'] ?? '');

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
