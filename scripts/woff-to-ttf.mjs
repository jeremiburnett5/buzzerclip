// FFmpeg can't read .woff, so the reel fonts are unpacked once into plain .ttf files.
import fs from "node:fs";
import zlib from "node:zlib";
for (const w of [600, 700]) {
  const b = fs.readFileSync(`node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff`);
  const n = b.readUInt16BE(12), head = Buffer.alloc(12 + n * 16), body = [];
  b.copy(head, 0, 4, 8); head.writeUInt16BE(n, 4);
  const e = Math.floor(Math.log2(n)); head.writeUInt16BE(16 << e, 6); head.writeUInt16BE(e, 8); head.writeUInt16BE(n * 16 - (16 << e), 10);
  let off = head.length;
  for (let i = 0; i < n; i++) {
    const d = 44 + i * 20, [at, comp, len] = [4, 8, 12].map((k) => b.readUInt32BE(d + k));
    const raw = b.subarray(at, at + comp), t = comp < len ? zlib.inflateSync(raw) : raw, h = 12 + i * 16;
    b.copy(head, h, d, d + 4); head.writeUInt32BE(b.readUInt32BE(d + 16), h + 4); head.writeUInt32BE(off, h + 8); head.writeUInt32BE(len, h + 12);
    const pad = Buffer.alloc((len + 3) & ~3); t.copy(pad); body.push(pad); off += pad.length;
  }
  fs.writeFileSync(`assets/fonts/barlow-condensed-${w}.ttf`, Buffer.concat([head, ...body]));
}
