import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";

/**
 * Every `{ sheet, frame }` sprite in /content must point at a 16×16 frame that has pixels.
 * DawnLike sheets leave gaps (Humanoid0 100–103 are empty), and a gap draws an invisible NPC.
 */

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "../..");
const ASSETS = join(ROOT, "public/assets/dawnlike");

/** Alpha per pixel for 8-bit RGBA or 8-bit palette PNGs (the only kinds the packs use). */
function decodeAlpha(file) {
  const png = readFileSync(file);
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let trns;
  const idat = [];
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("ascii", offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[12] !== 0) throw new Error(`${file}: only 8-bit, non-interlaced PNGs`);
      colorType = data[9];
    } else if (type === "tRNS") trns = data;
    else if (type === "IDAT") idat.push(data);
    offset += 12 + length;
  }
  const bpp = colorType === 6 ? 4 : colorType === 3 ? 1 : 0;
  if (!bpp) throw new Error(`${file}: colour type ${colorType} not handled`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= bpp ? pixels[y * stride + x - bpp] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= bpp ? pixels[(y - 1) * stride + x - bpp] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = up;
      else if (filter === 3) predictor = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      pixels[y * stride + x] = (value + predictor) & 0xff;
    }
  }
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    alpha[i] = colorType === 6 ? pixels[i * 4 + 3] : trns && pixels[i] < trns.length ? trns[pixels[i]] : 255;
  }
  return { width, height, alpha };
}

function frameHasPixels(sheet, frame) {
  const cols = sheet.width / 16;
  const fx = (frame % cols) * 16;
  const fy = Math.floor(frame / cols) * 16;
  if (fy + 16 > sheet.height) return false;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (sheet.alpha[(fy + y) * sheet.width + fx + x] > 0) return true;
  return false;
}

function jsonFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return jsonFiles(path);
    return name.endsWith(".json") ? [path] : [];
  });
}

function spriteRefs(value, where, out) {
  if (Array.isArray(value)) value.forEach((entry, index) => spriteRefs(entry, `${where}[${index}]`, out));
  else if (value && typeof value === "object") {
    const record = value;
    if (typeof record.sheet === "string" && typeof record.frame === "number") {
      const id = typeof record.id === "string" ? record.id : where;
      out.push({ where: id, sheet: record.sheet, frame: record.frame });
    }
    for (const [key, child] of Object.entries(record)) {
      const childWhere = typeof record.id === "string" ? `${record.id}.${key}` : `${where}.${key}`;
      spriteRefs(child, childWhere, out);
    }
  }
}

describe("content sprites", () => {
  it("point at frames that have pixels", () => {
    const refs = [];
    for (const file of jsonFiles(join(ROOT, "content"))) {
      if (file.includes(`${join("content", "maps")}`)) continue;
      spriteRefs(JSON.parse(readFileSync(file, "utf8")), file.slice(ROOT.length + 1), refs);
    }
    expect(refs.length).toBeGreaterThan(50);
    const sheets = new Map();
    const empty = [];
    for (const ref of refs) {
      if (!sheets.has(ref.sheet)) sheets.set(ref.sheet, decodeAlpha(join(ASSETS, ref.sheet)));
      if (!frameHasPixels(sheets.get(ref.sheet), ref.frame)) empty.push(`${ref.where}: ${ref.sheet} ${ref.frame}`);
    }
    expect(empty).toEqual([]);
  });
});
