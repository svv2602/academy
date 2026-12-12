#!/usr/bin/env node
// The portraits of the looks on the start screen (2026-12-08, the customer «ок, берем все»; the lead's choice (а)):
// the game itself photographs the heroine in each look of src/game/looks.ts - its own model, its own light - and
// the pictures lie in public/looks/<look>.webp. Not generated pictures: frames of our model (CREDITS.md).
//
//   node tools/look-portraits.mjs [port]     # from a copy with dist/ built (npm run build): writes public/looks/
//
// Taken again when the heroine's model, her items or a look change. `tools/look-portraits.test.mjs` (npm test) holds
// a picture for every look and none for a look that is gone.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright-core';
import { chromePath, GL_ARGS } from './chrome.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
export const OUT = join(ROOT, 'public/looks');
export const SIZE = 128;          // px: a square, twice the button's 52 px for a sharp phone screen
const port = Number(process.argv[2] ?? 4190);

const server = spawn(process.execPath, [join(ROOT, 'tools/e2e.mjs'), '--serve', String(port)], { cwd: ROOT, stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', stop);
await new Promise((r) => setTimeout(r, 3000));
const browser = await chromium.launch({ executablePath: chromePath(), args: [...GL_ARGS.gl, '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// a new player, the voice silent; noon whatever the clock (the debug address keeps it)
await page.goto(`http://localhost:${port}/?debug&q=2`);
await page.locator('#looks button').first().waitFor({ timeout: 120000 });
const looks = await page.$$eval('#looks button', (bs) => bs.map((b) => b.dataset.look));
mkdirSync(OUT, { recursive: true });
for (const id of looks) {
  await page.click(`#looks button[data-look="${id}"]`);
  await page.waitForTimeout(2500); /* clock: measure */
  // only her and the light: the world hidden, a plain backdrop of the start screen's lilac, the camera before her face
  const clip = await page.evaluate(() => {
    const { hero, cat, camera, scene, renderer, THREE } = window.__game;
    const head = hero.model.getObjectByName('head') ?? hero.model.getObjectByName('Head') ?? hero.root;
    const at = head.getWorldPosition(new THREE.Vector3());
    // her things (a cap, a wand, the wings) hang on the scene by themselves: kept is all that lies within 2 m of her head
    const hidden = [], box = new THREE.Box3(), mid = new THREE.Vector3();
    for (const o of scene.children) {
      if (o.isLight || !o.visible || o === hero.root) continue;
      if (o === cat?.root) { o.visible = false; hidden.push(o); continue; }
      box.setFromObject(o);
      if (!box.isEmpty() && box.getCenter(mid).distanceTo(at) < 2 && box.getSize(mid).length() < 4) continue;
      o.visible = false; hidden.push(o);
    }
    const was = { bg: scene.background, fog: scene.fog };
    scene.background = new THREE.Color('#f3ecfa'); scene.fog = null;
    const face = new THREE.Vector3(Math.sin(hero.root.rotation.y), 0, Math.cos(hero.root.rotation.y));
    const cam = camera.clone(); cam.aspect = 1; cam.fov = 30; cam.updateProjectionMatrix();
    cam.position.copy(at).addScaledVector(face, 2.6).add(new THREE.Vector3(0, 0.26, 0)); cam.lookAt(at.x, at.y + 0.18, at.z);
    const size = renderer.getSize(new THREE.Vector2());
    renderer.render(scene, cam);
    const url = renderer.domElement.toDataURL('image/png');
    hidden.forEach((o) => { o.visible = true; }); scene.background = was.bg; scene.fog = was.fog;
    return { url, w: size.x, h: size.y };
  });
  // the frame was drawn to the whole canvas with a square camera: its middle square is undistorted
  const png = Buffer.from(clip.url.split(',')[1], 'base64');
  const img = sharp(png); const m = await img.metadata();
  const side = Math.min(m.width, m.height);
  await sharp(png).extract({ left: Math.round((m.width - side) / 2), top: Math.round((m.height - side) / 2), width: side, height: side })
    .resize(SIZE, SIZE).webp({ quality: 86 }).toFile(join(OUT, `${id}.webp`));
  console.log(`[looks] ${id}: public/looks/${id}.webp`);
}
if (errors.length) { console.error(`[looks] errors of the page: ${errors.join('; ')}`); process.exitCode = 1; }
await browser.close(); stop(); process.exit(process.exitCode ?? 0);
