// Time marked alone on the CommonMark examples, like test/bench.js: node lab/benchv.mjs <dir> [gfm]
import { readFileSync } from 'node:fs';
const [dir, gfm] = process.argv.slice(2);
const { Marked } = await import(new URL(`../${dir}/marked.esm.js`, import.meta.url));
const m = new Marked({ gfm: gfm === 'gfm' });
const specs = JSON.parse(readFileSync(new URL('../test/specs/commonmark/commonmark.0.31.2.json', import.meta.url), 'utf8')).map(s => s.markdown);
const t = process.hrtime.bigint();
for (const s of specs) for (let i = 0; i < 1000; i++) m.parse(s);
console.log(Number((process.hrtime.bigint() - t) / 1000000n));
