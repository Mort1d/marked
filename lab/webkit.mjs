// The same measurements as safari.mjs in the WebKit build that Playwright ships: node lab/webkit.mjs <version>...
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { webkit } from 'playwright';
import { picture } from './picture.mjs';
import { probe } from './probe.mjs';

mkdirSync('out', { recursive: true });
const png = picture(840, 480).toString('base64');
const doc = `# Trip report\n\nDay one, at the lake:\n\n![The lake](data:image/png;base64,${png})\n\nDay two was **even better**.\n`;
const browser = await webkit.launch();
console.log('WebKit', browser.version());
const results = {};
for (const v of process.argv.slice(2)) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.setContent('<!doctype html><meta charset="utf-8"><style>body{font:17px sans-serif;margin:24px;overflow-wrap:anywhere}img{max-width:100%}</style><div id="out"></div>');
  await page.addScriptTag({ content: readFileSync(`versions/${v}.js`, 'utf8') });
  results[v] = await page.evaluate(`new Promise(resolve => { (function() { ${probe} })(resolve); })`);
  console.log(v, JSON.stringify(results[v].limits), JSON.stringify(results[v].ms));
  await page.evaluate(t => { document.getElementById('out').innerHTML = window.marked.parse(t); }, doc);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `out/webkit-${v}.png` });
  await page.close();
}
writeFileSync('out/webkit.json', JSON.stringify({ version: browser.version(), embeddedImageCharacters: png.length, results }, null, 2));
console.log('embedded picture in the screenshots:', png.length, 'characters of base64');
await browser.close();
