#!/usr/bin/env node
// The pictures of the bank of pictures (public/art/, src/core/art.ts) from the accepted originals: each PNG (or JPEG,
// WebP) becomes public/art/<its name>.webp, cut to its shape and size, at the best quality that keeps it within its
// share of the bank's limit (tools/dist-size.mjs MAX_ART: 3 MB for the cards' pictures and the book's together).
//
//   node tools/art.mjs [--size 640x400] [--max 35000] <picture>...   # writes public/art/<name>.webp, prints its bytes
//
// The name is the file's own name without its extension (`cat_sleep.png` -> art/cat_sleep.webp): the names the cards
// ask for are src/s3/riddle-art.ts and src/game/tasks/job-art.ts. Every picture needs its line in CREDITS.md.
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import sharp from 'sharp';
import { MAX_ART_FILE } from './dist-size.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
export const OUT = join(ROOT, 'public/art');
/** The cards' pictures: 16:10, sharp enough on a phone at the card's 170 px. */
export const SIZE = [640, 400];
/** The share of one card's picture: 40 of them and the book's within 3 MB. */
export const MAX_BYTES = 35_000;

/** The webp of `input` at `w`x`h`: the highest quality from 82 down to 40 whose bytes are within `max`, else the smallest. */
export async function artWebp(input, w, h, max) {
  let out = null;
  for (let q = 82; q >= 40; q -= 6) {
    out = await sharp(input).resize(w, h, { fit: 'cover', position: 'attention' }).webp({ quality: q, effort: 6, smartSubsample: true }).toBuffer();
    if (out.length <= max) return { out, q };
  }
  return { out, q: 40 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), files = [];
  let [w, h] = SIZE, max = MAX_BYTES;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--size') [w, h] = args[++i].split('x').map(Number);
    else if (args[i] === '--max') max = Number(args[++i]);
    else files.push(args[i]);
  }
  if (!files.length || max > MAX_ART_FILE) { console.error(`node tools/art.mjs [--size WxH] [--max bytes <= ${MAX_ART_FILE}] <picture>...`); process.exit(1); }
  mkdirSync(OUT, { recursive: true });
  for (const f of files) {
    const name = basename(f, extname(f)), to = join(OUT, `${name}.webp`);
    const { out, q } = await artWebp(f, w, h, max);
    writeFileSync(to, out);
    const bytes = statSync(to).size;
    console.log(`art/${name}.webp: ${w}x${h}, quality ${q}, ${bytes} bytes${bytes > max ? ` - over ${max}` : ''}`);
  }
}
