// The fitting room: sheets of the heroine in every thing she can wear, from every side (the lead 2026-12-15: the things
// did not always sit on her right). It draws in a page of a game already served - `npm run dev -- --port <port>` of this
// copy or a dist behind `node tools/e2e.mjs --serve <port>` - and needs no build of its own.
//   node tools/fitting.mjs <url> <out dir> [only]      only: a regexp of the sheets' names (head-crown, wings, arms, shoes ...)
import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromePath, GL_ARGS } from './chrome.mjs';
import { FIT_LIMITS, measureHeadFit } from './fitting-measure.mjs';
const [URL_, OUT, only] = process.argv.slice(2);
if (!URL_ || !OUT) { console.error('usage: node tools/fitting.mjs <url> <out dir> [only]'); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const stop = () => {};
const b = await chromium.launch({ executablePath: chromePath(), args: [...GL_ARGS.gl, '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await b.newContext({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 1 })).newPage();
page.on('console', (m) => { if (/BANDFIT|OVAL|SHIFT|RING/.test(m.text())) console.log(m.text()); });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`${URL_.replace(/\/$/, '')}/?debug&q=2`);
await page.waitForSelector('#play', { state: 'visible', timeout: 120000 });
await page.click('#play'); await page.waitForTimeout(4000); /* clock: measure */
await page.evaluate(() => {
  const G = __game, T = G.THREE;
  G.wardrobe.give('all'); G.teleport(0, 14); G.closeup(3.2);
  window.frames = (n) => new Promise((r) => { const f = () => (--n > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); });
  window.dress = async ({ head = null, wand = null, wings = null, hair = 'hair-own', cut = 'cut-own', shoes = 'shoes', season = [], pose = null }) => {
    G.gear.set('head', head); G.gear.set('wand', wand); G.gear.set('wings', wings); G.gear.set('trail', null);
    G.wardrobe.wear(hair); G.wardrobe.wear(cut);
    // the boots are gone from the game (wear() refuses them and keeps the pair before): an old save holding them is put in as it was
    if (shoes === 'boots') G.wardrobe.restore({ ...G.save.wardrobe, shoes: 'boots', owned: [...new Set([...(G.save.wardrobe?.owned ?? []), 'boots'])] }); else G.wardrobe.wear(shoes); await G.wardrobe.season(season);
    if (pose) G.heroPose([pose]);
    await frames(pose ? 25 : 15);
  };
  // `views`: [yaw from her face, pitch up, what: head|body|feet]
  window.snap = (ctx, x, y, s, [yaw, up, what]) => {
    const { hero, cat, camera, scene, renderer } = G;
    const head = hero.model.getObjectByName('head') ?? hero.model.getObjectByName('Head');
    const h = head.getWorldPosition(new T.Vector3()), r = hero.root.position;
    const at = what === 'head' ? h.clone().setY(h.y + .25) : what === 'arm' ? r.clone().setY(r.y + .52) : what === 'feet' ? r.clone().setY(r.y + .14) : r.clone().setY(r.y + .68);
    const d = what === 'head' ? 2.1 : what === 'arm' ? 1.5 : what === 'feet' ? 1.0 : 3.5;
    const hidden = [], box = new T.Box3(), mid = new T.Vector3();
    for (const o of scene.children) {
      if (o.isLight || !o.visible || o === hero.root) continue;
      if (o !== cat?.root) { box.setFromObject(o); if (!box.isEmpty() && box.getCenter(mid).distanceTo(h) < 2 && box.getSize(mid).length() < 4 && !o.isPoints) continue; }
      o.visible = false; hidden.push(o);
    }
    const was = { bg: scene.background, fog: scene.fog }; scene.background = new T.Color('#b9d7c4'); scene.fog = null;
    // her head is turned a little by the idle: the head views are taken square to where it looks (its turn from the bind pose)
    let turn = 0;
    if (what === 'head') {
      let sk = null; hero.model.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o; });
      const i = sk.skeleton.bones.findIndex((b) => /^head$/i.test(b.name));
      if (i >= 0) {
        const d = sk.skeleton.bones[i].matrixWorld.clone().multiply(sk.skeleton.boneInverses[i]).premultiply(hero.model.matrixWorld.clone().invert());
        const f = new T.Vector3(0, 0, 1).transformDirection(d);
        turn = Math.atan2(f.x, f.z);
      }
    }
    const a = hero.root.rotation.y + yaw + turn, cam = camera.clone(); cam.aspect = 1; cam.fov = 30; cam.updateProjectionMatrix();
    cam.position.set(at.x + Math.sin(a) * d * Math.cos(up), at.y + d * Math.sin(up), at.z + Math.cos(a) * d * Math.cos(up)); cam.lookAt(at);
    renderer.render(scene, cam);
    const c = renderer.domElement, m = Math.min(c.width, c.height);
    ctx.drawImage(c, (c.width - m) / 2, (c.height - m) / 2, m, m, x, y, s, s);
    hidden.forEach((o) => { o.visible = true; }); scene.background = was.bg; scene.fog = was.fog;
  };
  window.info = () => { const r = __game.hero.root.position, o = []; __game.scene.traverseVisible((m) => { if (/bow|wing|boot|shoe|feet/i.test(m.name)) o.push(m.name); }); return JSON.stringify({ state: __game.wardrobe.state(), o: o.slice(0, 20) }); };
  window.sheet = async (rows, s = 200) => {
    const cols = Math.max(...rows.map((r) => r.reduce((n, c) => n + c.views.length, 0)));
    const cv = document.createElement('canvas'); cv.width = cols * s; cv.height = rows.length * (s + 16);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.font = '600 12px sans-serif';
    for (const [j, row] of rows.entries()) { let i = 0; for (const c of row) { await dress(c.wear); ctx.fillStyle = '#222'; ctx.fillText(c.name, i * s + 3, j * (s + 16) + 12); for (const v of c.views) snap(ctx, i++ * s, j * (s + 16) + 16, s, v); } }
    return cv.toDataURL('image/png');
  };
});
const q = Math.PI / 4, HAIR = ['hair-own', 'hair-ponytail', 'hair-braids', 'hair-bob-daisy', 'hair-curls', 'hair-buns', 'hair-chestnut-bob'];
const HEAD = ['wreath', 'crown', 'wizard_hat', 'earrings_star', 'feather_crown', 'acorn_cap', 'mushroom_hat', 'shell_tiara', 'fairy_flower_clip', 'sugar_wreath', 'key_clip', 'tiara', 'wizard_cap'];
const F = [0, .05, 'head'], S = [2 * q, .05, 'head'], B = [4 * q, .1, 'head'], TQ = [q, .05, 'head'];
const body = (...yaws) => yaws.map((y) => [y * q, .08, 'body']);
const jobs = {};
for (const it of HEAD) jobs[`head-${it}`] = [HAIR.slice(0, 2), HAIR.slice(2, 4), HAIR.slice(4, 6), HAIR.slice(6)].map((hs) => hs.map((h) => ({ name: `${it} · ${h.slice(5)}`, wear: { head: it, hair: h }, views: [F, S, B] })).slice(0));
const WINGS = ['wings_petals', 'wings_butterfly', 'wings_leaf', 'wings_fin', 'wings_caramel', 'wings_cloud'];
jobs.wings = WINGS.map((w) => [{ name: `${w} · own`, wear: { wings: w }, views: body(0, 2, 4) }, { name: `${w} · braids`, wear: { wings: w, hair: 'hair-braids' }, views: body(3) }, { name: `${w} · jacket`, wear: { wings: w, season: ['jacket', 'boots'] }, views: body(2, 4) }, { name: `${w} · raincoat`, wear: { wings: w, season: ['raincoat', 'wellies'] }, views: body(2, 4) }]);
jobs.dresses = ['own', 'pink', 'mint', 'blue', 'peach', 'lavender', 'yellow', 'vyshyvanka'].map((c) => [{ name: c, wear: { cut: `cut-${c}` }, views: body(0, 1, 2, 4) }, { name: `${c} Walk`, wear: { cut: `cut-${c}`, pose: 'Walk' }, views: body(1, 2) }, { name: `${c} Sit`, wear: { cut: `cut-${c}`, pose: 'Sit' }, views: body(1) }]);
const set = (name, season, more = {}) => [{ name, wear: { season, ...more }, views: [...body(0, 2, 4), F, TQ, S, B] }];
jobs.season = [set('hat', ['hat']), set('scarf', ['scarf']), set('scarf · braids', ['scarf'], { hair: 'hair-braids' }), set('scarf · bob', ['scarf'], { hair: 'hair-chestnut-bob' }), set('jacket', ['jacket']), set('jacket+scarf', ['jacket', 'scarf']), set('raincoat', ['raincoat']), set('raincoat · braids', ['raincoat'], { hair: 'hair-braids' }), set('umbrella · buns', ['umbrella'], { hair: 'hair-buns' }), set('umbrella · crown', ['umbrella'], { head: 'crown' }), set('hat · crown', ['hat'], { head: 'crown' }), set('mittens · wand', ['mittens'], { wand: 'wand_star' })];
jobs.hands = ['wand_star', 'wand_crystal', 'wand_seaberry', 'wand_cloudpeach', 'wand_firefly', 'wand_flower', 'wand_moon', 'wand_leaf'].map((w) => [{ name: w, wear: { wand: w }, views: body(0, 6, 2) }, { name: `${w} Walk`, wear: { wand: w, pose: 'Walk' }, views: body(1, 7) }]);
const feet = (n, w) => ({ name: n, wear: w, views: [[0, .25, 'feet'], [2 * q, .15, 'feet'], [4 * q, .2, 'feet']] });
jobs.feet = [[feet('shoes', {}), feet('bow', { shoes: 'bow' })], [feet('boots', { shoes: 'boots' }), feet('winged', { shoes: 'winged' })], [feet('season boots', { season: ['boots'] }), feet('wellies', { season: ['wellies'] })]];
const sides = [[0,.1,'arm'],[q,.1,'arm'],[2*q,.1,'arm'],[4*q,.1,'arm'],[6*q,.1,'arm']];
const c = (name, wear) => [{ name, wear: { pose: 'Idle', ...wear }, views: sides }];
jobs.arms = [c('jacket',{season:['jacket']}), c('jacket Walk',{season:['jacket'],pose:'Walk'}), c('raincoat',{season:['raincoat']}), c('raincoat Walk',{season:['raincoat'],pose:'Walk'}), c('umbrella raincoat',{season:['raincoat','umbrella']}), c('wand',{wand:'wand_star'}), c('wings leaf',{wings:'wings_leaf'}), c('wings caramel',{wings:'wings_caramel'})];
const fs = [[0,.3,'feet'],[q,.25,'feet'],[2*q,.15,'feet'],[4*q,.2,'feet']];
const f = (name, wear) => ({ name, wear: { pose: 'Idle', ...wear }, views: fs });
jobs.shoes = [[f('shoes',{})],[f('bow',{shoes:'bow'})],[f('boots',{shoes:'boots'})],[f('winged',{shoes:'winged'})],[f('wellies',{season:['wellies']})],[f('season boots',{season:['boots']})]];
// `measure`: the numbers of every thing on the head with every hairdo (gap to the hair, the share seen) against FIT_LIMITS
if (!only || /measure/.test(only)) {
  let bad = 0;
  for (const it of HEAD.filter((x) => !['earrings_star', 'wizard_hat', 'wizard_cap', 'acorn_cap', 'mushroom_hat', 'fairy_flower_clip', 'key_clip'].includes(x))) for (const h of HAIR) {
    await page.evaluate((w) => dress(w), { head: it, hair: h });
    const m = await page.evaluate(measureHeadFit, it);
    const ok = !m.error && m.gap <= FIT_LIMITS.gap && m.shown >= FIT_LIMITS.shown && m.lean <= FIT_LIMITS.side;
    if (!ok) bad++;
    console.log(`${ok ? 'ok ' : 'BAD'} ${it.padEnd(14)} ${h.padEnd(18)} ${m.error ?? `gap ${(m.gap * 100).toFixed(1)} cm, shown ${(m.shown * 100).toFixed(0)} %, lean ${(m.lean * 100).toFixed(1)} cm (L ${(m.sides.left * 100).toFixed(1)} R ${(m.sides.right * 100).toFixed(1)} F ${(m.sides.front * 100).toFixed(1)} B ${(m.sides.back * 100).toFixed(1)})`}`);
  }
  console.log(bad ? `fitting: ${bad} things do not sit` : 'fitting: all sit');
}
for (const [name, rows] of Object.entries(jobs)) {
  if (only && !new RegExp(only).test(name)) continue;
  const url = await page.evaluate((r) => sheet(r, 250), rows);
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log(name);
}
await b.close(); stop(); process.exit(0);
