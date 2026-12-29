// Draws a small landscape with film grain and encodes it as PNG, so the example does not need a real photo.
import { deflateSync, crc32 } from 'node:zlib';
export function picture(w, h) {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const ridge = (x, base, amp, f, p) => base + amp * (Math.sin(x * f + p) * 0.6 + Math.sin(x * f * 2.7 + p * 3) * 0.3 + Math.sin(x * f * 6.1 + p) * 0.1);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = y / h;
      const lake = 0.66;
      const v = u > lake ? 2 * lake - u : u;
      let c = mix([64, 104, 168], [250, 196, 140], v / 0.55);
      const sun = Math.hypot((x / w - 0.7) * w / h, v - 0.36);
      c = mix(c, [255, 236, 190], sun < 0.05 ? 1 : 0.5 * Math.exp(-(sun - 0.05) * 9));
      if (v > ridge(x, 0.44, 0.08, 0.009, 1)) c = [122, 118, 158];
      if (v > ridge(x, 0.52, 0.07, 0.013, 4)) c = [74, 82, 120];
      if (v > ridge(x, 0.61, 0.03, 0.03, 2)) c = [32, 48, 66];
      if (u > lake) c = mix(c, [46, 76, 110], 0.35 + 0.15 * Math.sin(y * 1.3 + Math.sin(x * 0.05) * 2));
      const grain = (rnd() - 0.5) * 16;
      const o = y * (w * 3 + 1) + 1 + x * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.max(0, Math.min(255, c[i] + grain + (rnd() - 0.5) * 5));
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
