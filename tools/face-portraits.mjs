#!/usr/bin/env node
// The faces of the residents in the task window (the lead's word of 2026-12-15: «лица жителей — снимки их моделей»): the game
// itself photographs each resident of a world - his own model, his own light - head first, on a warm plain backdrop, and the
// pictures lie in public/art/face-<id>.webp (the art bank, src/core/art.ts: a lazy bank, not the first load). Not generated
// pictures: frames of our models (CREDITS.md).
//
//   npx vite --port 4650 --strictPort &            # a dev server of the copy (no build needed)
//   node tools/face-portraits.mjs [port] [world,...] [id,...]
//
// Taken again when a resident's model changes (a crown, a bag, a cap). `id` is the character's id of its world's table
// (src/worlds/<id>/voices.ts), the same as `speakerId` gives the window.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright-core';
import { chromePath, GL_ARGS } from './chrome.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
export const OUT = join(ROOT, 'public/art');
export const SIZE = 96;                 // px: a square, the window's badge is 84 px (64 on a low screen), the picture sharp on a phone
const port = Number(process.argv[2] ?? 4650);
const worlds = (process.argv[3] ?? 'fairy,forest,sea,sweet,sky,reserve').split(',');
const only = process.argv[4] ? process.argv[4].split(',') : null;
/** How a resident is framed when the default (the upper part of the figure) is not right: `h` of the looked-at point's height (0 = base, 1 = top), `d` the distance in heights. */
const FRAME = { unicorn: { h: 0.9, d: 1.35, turn: 0.2 }, deer: { h: 0.85, d: 1.25, turn: 0.12 }, queen: { h: 0.88, d: 0.9 }, chirika: { h: 0.62, d: 2.4 }, iskorka: { h: 0.5, d: 2.4 }, pantsyr: { h: 0.5, d: 3.6 }, borovik: { h: 0.74 }, shustrik: { h: 0.74, d: 1.2 }, fox: { h: 0.74, d: 1.9 }, pastila: { h: 0.8, d: 1.0 }, lazur: { h: 0.8, d: 1.0 }, veterok: { h: 0.8, d: 1.0 }, polosatik: { h: 0.8, d: 1.0 } };

const browser = await chromium.launch({ executablePath: chromePath(), args: [...GL_ARGS.gl, '--ignore-gpu-blocklist', '--mute-audio'] });
mkdirSync(OUT, { recursive: true });
let bad = 0;
for (const world of worlds) {
  const page = await (await browser.newContext({ viewport: { width: 700, height: 700 }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${port}/?debug&q=2&world=${world}`);
  await page.waitForFunction(() => window.__game && Array.isArray(window.__game.npcs) && window.__game.npcs.length > 0, null, { timeout: 120000 });
  await page.waitForTimeout(3000); /* clock: measure */
  const ids = await page.evaluate(() => window.__game.npcs.map((n) => n.def.id));
  for (const id of ids) {
    if (only && !only.includes(id)) continue;
    const frame = FRAME[id] ?? {};
    const clip = await page.evaluate(({ id, frame }) => {
      const { npcs, camera, scene, renderer, THREE } = window.__game;
      const n = npcs.find((x) => x.def.id === id);
      const root = n.actor.root;
      // everything but the figure and its parents is hidden (a resident may stand in a group of its world: a fairy's NPC)
      const hidden = [], chain = new Set();
      for (let o = root; o; o = o.parent) chain.add(o);
      const keep = (c) => c.isMesh && c.geometry?.type === 'ConeGeometry' && c.material?.emissive?.getHex() === 0xffc94d;   // the unicorn's horn: a child of the scene, not of the figure
      const hide = (node) => { for (const c of node.children) { if (c === root || c.isLight || !c.visible || keep(c)) continue; if (chain.has(c)) hide(c); else { c.visible = false; hidden.push(c); } } };
      root.traverse((o) => { o.visible = true; });
      hide(scene);
      const was = { bg: scene.background, fog: scene.fog };
      scene.background = new THREE.Color('#fdf1d6'); scene.fog = null;
      const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), h = size.y;
      const mid = box.getCenter(new THREE.Vector3());
      const head = new THREE.Vector3(mid.x, box.min.y + h * (frame.h ?? 0.68), mid.z);
      const turn = root.rotation.y + (frame.turn ?? 0);   // `turn`: the camera goes round the figure when the face looks another way
      const fwd = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
      const cam = camera.clone(); cam.aspect = 1; cam.fov = 28; cam.updateProjectionMatrix();
      cam.position.copy(head).addScaledVector(fwd, h * (frame.d ?? 1.5)).add(new THREE.Vector3(0, h * 0.06, 0)); cam.lookAt(head);
      renderer.render(scene, cam);
      const url = renderer.domElement.toDataURL('image/png');
      hidden.forEach((o) => { o.visible = true; }); scene.background = was.bg; scene.fog = was.fog;
      const s = renderer.getSize(new THREE.Vector2());
      return { url, w: s.x, h: s.y, height: h };
    }, { id, frame });
    if (clip.height < 0.05) { console.log(`[faces] ${world}/${id}: no figure, skipped`); continue; }
    const png = Buffer.from(clip.url.split(',')[1], 'base64');
    const m = await sharp(png).metadata();
    const side = Math.min(m.width, m.height);
    await sharp(png).extract({ left: Math.round((m.width - side) / 2), top: Math.round((m.height - side) / 2), width: side, height: side })
      .resize(SIZE, SIZE).webp({ quality: 80 }).toFile(join(OUT, `face-${id}.webp`));
    console.log(`[faces] ${world}/${id}: public/art/face-${id}.webp (figure ${clip.height.toFixed(2)} m)`);
  }
  if (errors.length) { console.error(`[faces] ${world}: errors of the page: ${errors.join('; ')}`); bad++; }
  await page.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
