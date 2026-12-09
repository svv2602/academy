#!/usr/bin/env node
// The pictures of the pieces for the strip of the building (src/game/build/icons.ts; the customer 2026-12-09 11:20 «ок,
// делаем сразу все пункты по максимуму…»): each kind of ICON_KINDS drawn by the game's own shapes, tints, material and
// light, three quarters from above, on a transparent ground - public/build-icons/<kind>.webp, 128². Frames of our own
// shapes (src/game/build/pieces.ts), not generated pictures.
//
//   node tools/build-icons.mjs [port]     # vite's development server on the port (default 4191) serves
//                                         # tools/build-icons.html; nothing is built
//
// Taken again when a shape or a tint of a piece changes, or a kind is added. npm test
// (src/game/build/icons.test.ts) holds a picture for every kind of ICON_KINDS and none for a kind that is gone.
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright-core';
import { chromePath, GL_ARGS } from './chrome.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
export const OUT = join(ROOT, 'public/build-icons');
export const SIZE = 128;          // px: a square, about twice a button of the strip (44-56 px) for a sharp phone screen
const port = Number(process.argv[2] ?? 4191);

const server = spawn(join(ROOT, 'node_modules/.bin/vite'), ['--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', stop);
const browser = await chromium.launch({ executablePath: chromePath(), args: [...GL_ARGS.gl, '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
for (let i = 0; ; i++) {
  try { await page.goto(`http://localhost:${port}/tools/build-icons.html`); break; } catch (e) { if (i > 30) throw e; await new Promise((r) => setTimeout(r, 1000)); }
}
await page.waitForFunction(() => window.iconsReady === true, null, { timeout: 120000 });
const kinds = await page.evaluate(() => window.iconKinds());
mkdirSync(OUT, { recursive: true });
// a kind gone leaves no picture behind
for (const f of readdirSync(OUT)) if (!kinds.includes(f.replace(/\.webp$/, ''))) rmSync(join(OUT, f));
for (const kind of kinds) {
  const url = await page.evaluate((k) => window.drawIcon(k), kind);
  await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(SIZE, SIZE).webp({ quality: 88, alphaQuality: 100 }).toFile(join(OUT, `${kind}.webp`));
  console.log(`[build-icons] ${kind}: public/build-icons/${kind}.webp`);
}
if (errors.length) { console.error(`[build-icons] errors of the page: ${errors.join('; ')}`); process.exitCode = 1; }
await browser.close(); stop(); process.exit(process.exitCode ?? 0);
