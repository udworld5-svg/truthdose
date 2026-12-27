// Generates the PWA icons as PNG files with no image library (pure Node + zlib).
// Design: teal rounded square, white shield, teal check mark inside.

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function png(width, height, pixels) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function inShield(x, y) {
  // x, y in 0..1. Shield: rounded top block with a pointed bottom.
  const left = 0.26, right = 0.74, top = 0.2, shoulder = 0.56, tip = 0.84;
  if (y < top - 0.06 || y > tip) return false;
  if (y < shoulder) {
    const r = 0.08;
    if (x < left + r && y < top + r) return Math.hypot(x - (left + r), y - (top + r)) <= r;
    if (x > right - r && y < top + r) return Math.hypot(x - (right - r), y - (top + r)) <= r;
    return x >= left && x <= right && y >= top;
  }
  const half = ((tip - y) / (tip - shoulder)) * ((right - left) / 2);
  return Math.abs(x - 0.5) <= half;
}

function render(size) {
  const buf = Buffer.alloc(size * size * 4);
  const S = size;
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const x = (px + 0.5) / S, y = (py + 0.5) / S;
      // rounded square background
      const r = 0.2;
      let bg = true;
      const cx = Math.min(Math.max(x, r), 1 - r), cy = Math.min(Math.max(y, r), 1 - r);
      if (Math.hypot(x - cx, y - cy) > r) bg = false;
      let col = [0, 0, 0, 0];
      if (bg) {
        const g = y;
        col = [Math.round(15 + 10 * g), Math.round(118 + 30 * g), Math.round(110 + 30 * g), 255];
      }
      if (inShield(x, y)) col = [255, 255, 255, 255];
      // check mark inside shield (teal)
      const d1 = distToSegment(x, y, 0.38, 0.51, 0.47, 0.6);
      const d2 = distToSegment(x, y, 0.47, 0.6, 0.64, 0.4);
      if (inShield(x, y) && Math.min(d1, d2) < 0.035) col = [15, 118, 110, 255];
      const i = (py * S + px) * 4;
      buf[i] = col[0]; buf[i + 1] = col[1]; buf[i + 2] = col[2]; buf[i + 3] = col[3];
    }
  }
  return png(S, S, buf);
}

mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
for (const size of [192, 512]) {
  writeFileSync(new URL(`../icons/icon-${size}.png`, import.meta.url), render(size));
  console.log(`icons/icon-${size}.png`);
}
