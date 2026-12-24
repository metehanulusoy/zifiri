import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, 8 + data.length);
  return out;
}

/** Encodes ABGR pixels (the frame format) as PNG, enlarged by a whole number. */
export function encodePng(px: Uint32Array, w: number, h: number, scale = 1, alpha = false): Buffer {
  const W = w * scale;
  const H = h * scale;
  const bpp = alpha ? 4 : 3;
  const raw = Buffer.alloc((W * bpp + 1) * H);
  for (let y = 0, o = 0; y < H; y++) {
    raw[o++] = 0;
    const row = Math.floor(y / scale) * w;
    for (let x = 0; x < W; x++) {
      const c = px[row + Math.floor(x / scale)];
      raw[o++] = c & 255;
      raw[o++] = (c >>> 8) & 255;
      raw[o++] = (c >>> 16) & 255;
      if (alpha) raw[o++] = c >>> 24;
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head[8] = 8;
  head[9] = alpha ? 6 : 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

export function savePng(file: string, px: Uint32Array, w: number, h: number, scale = 1): void {
  writeFileSync(file, encodePng(px, w, h, scale));
}
