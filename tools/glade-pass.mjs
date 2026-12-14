// «Моя галявина» (WORLD-29; src/worlds/glade/): the way there and back in the published build, played by the part
// "glade" of tools/worlds.mjs (and alone: node tools/glade-pass.mjs <url>).
//
//   1. with the network: the hub of a save with the first world played - its wicket by the Tree (its action button) to
//      the glade, she arrives in front of the glade's wicket facing the plot; the picture and the draw calls of its
//      frame (a line, for the claim); the glade's wicket home - she arrives in front of the hub's wicket.
//   2. without the network: the glade downloaded while the hub was played (the first of the next worlds, `nextWorlds`),
//      the network off, the page reloaded into the hub - the wicket takes her to the glade all the same, from the cache.
//   3. the wicket of a save with the first world not played: no action button (the glade opens with the first world).
//   4. the first world's wicket (src/worlds/fairy/layout.ts GLADE_WICKET): to the glade, and its wicket home takes her back
//      to the first world, in front of that wicket - home is where she came from.
//   5. the room of the family's house (src/worlds/glade/family-room.ts): in by the house's door, the room's picture and
//      its draw calls, the table laid for supper and cleared; out by its own door. A save whose day begins at home
//      (lastWorld «glade», its place HOME_START) launches straight into the room.
// A page error or an error or warning of the console fails it.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GROUPS, seenPrologue } from './e2e-saves.mjs';
import { hoursOfDay, hubSettled } from './world-pass.mjs';
import { VIEWPORTS } from './chrome.mjs';

/** The hub's wicket and where she comes back (src/worlds/hub/layout.ts WICKET, WICKET_ARRIVAL), the glade's (src/worlds/glade/index.ts). */
const A = ((3 + 4) / 2 / 5) * Math.PI * 2;
export const HUB_WICKET = { x: Math.sin(A) * 5.5, z: Math.cos(A) * 5.5 };
export const HUB_BACK = { x: Math.sin(A) * 3.9, z: Math.cos(A) * 3.9 };
export const GLADE_WICKET = { x: 0, z: 9 };
export const GLADE_SPAWN = { x: 0, z: 6.5 };
/** The first world's wicket and where she comes back to it (src/worlds/fairy/layout.ts GLADE_WICKET, FROM_GLADE). */
export const FAIRY_WICKET = { x: -4.5, z: 16 };
export const FAIRY_BACK = { x: -2.7, z: 16 };
/** The spot before the door of the family's house (src/worlds/glade/family-house.ts HOUSE_SPOTS.door through houseAt). */
export const HOUSE_DOOR = { x: -9.46, z: -7.25 };
/** Inside the room's door (src/game/home-start.ts HOME_START). */
export const HOME_START = { x: 0, z: -147.5 };
/** m: the most draw calls of a frame inside the room. */
export const ROOM_CALLS = 45;

/** Plays the three; returns { problems, told }. `browser`: a playwright browser; `url`: the build served; `shots`: its pictures. */
export async function gladePass(browser, url, shots, { slow = false } = {}) {
  mkdirSync(shots, { recursive: true });
  const problems = [], told = [];
  const T = (ms) => (slow ? ms * 4 : ms);
  const ctxOf = async (save) => {
    const ctx = await browser.newContext({ viewport: { ...VIEWPORTS.mobile }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    await ctx.addInitScript((s) => { if (!localStorage.getItem('amw-save')) localStorage.setItem('amw-save', s); for (const k of ['amw-gift-hold', 'amw-deal-hold', 'amw-break-hold', 'amw-mystery-hold', 'amw-trade-hold']) sessionStorage.setItem(k, '1'); }, JSON.stringify(seenPrologue(save)));
    return ctx;
  };
  const pageOf = async (ctx, name) => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`${name}: pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${name}: console ${m.type()}: ${m.text()}`); });
    const g = (fn, arg) => page.evaluate(fn, arg);
    const until = (fn, arg, what, ms = 120000) => page.waitForFunction(fn, arg, { timeout: T(ms), polling: 200 }).catch(async () => { /* clock: helper */
      await page.screenshot({ path: join(shots, `stuck-${name.replace(/\W+/g, '-')}.png`) }).catch(() => {});
      throw new Error(`${name}: ${what}: ${JSON.stringify(await g(() => ({ world: __game.world, busy: __game.busy, transitioning: __game.transitioning, button: document.querySelector('#btnAct')?.classList.contains('hidden') ? null : document.querySelector('#btnAct')?.textContent, at: [+__game.hero.root.position.x.toFixed(1), +__game.hero.root.position.z.toFixed(1)] })).catch(() => null))}`);
    });
    const inWorld = (w) => until((id) => {
      if (__game.story?.active) __game.story.skip();
      if (__game.flyoverPlayer?.active) __game.flyoverPlayer.skip();
      if (!document.querySelector('#fanfare').classList.contains('hidden')) document.querySelector('#fanfareOk')?.click();
      return __game.world === id && !__game.transitioning;
    }, w, `not in the world "${w}"`);
    const settledHub = async () => { await inWorld('hub'); await until(hubSettled, null, 'the hub did not settle'); };
    const at = () => g(() => ({ x: __game.hero.root.position.x, z: __game.hero.root.position.z }));
    const near = (p, q, m = 0.8) => Math.hypot(p.x - q.x, p.z - q.z) <= m;
    /** She stands at `p`: is there an action button? (pressed when `press`) */
    const button = async (p, press) => {
      await g(([x, z]) => { __game.teleport(x, z); }, [p.x, p.z]);
      const shown = await page.waitForFunction(() => !document.querySelector('#btnAct').classList.contains('hidden'), null, { timeout: T(6000), polling: 200 }).then(() => true, () => false); /* clock: helper */
      // no button where one is wanted: its picture, to see what stood over it
      if (!shown && press) await page.screenshot({ path: join(shots, `no-button-${name.replace(/\W+/g, '-')}.png`) }).catch(() => {});
      if (shown && press) await page.locator('#btnAct').dispatchEvent('pointerdown');
      return shown;
    };
    const start = async (world) => {
      await page.goto(`${url}?debug&world=${world}&q=2`);
      await page.locator('#play').waitFor({ state: 'visible', timeout: T(240000) }); /* clock: page-load */
      // the scenes of achievements held: a save of the first world played shows «Перша частинка» and the like on entering
      // it - on a slow runner after she settled, over the wicket's button (the gate of b6e4004a, 2026-12-06)
      await g(() => __game.ach.hold());
      await page.click('#play');
    };
    const settled = async (w) => { await inWorld(w); await until(() => !__game.busy && !__game.transitioning, null, `the world "${w}" did not settle`); };
    return { page, g, until, inWorld, settledHub, settled, at, near, button, start };
  };

  // ---- 1. there and back with the network ----
  const ctx = await ctxOf(GROUPS.grown.save());
  try {
    const p = await pageOf(ctx, 'with the network');
    await p.start('hub');
    await p.settledHub();
    if (!(await p.button(HUB_WICKET, true))) throw new Error('the hub: no action button at the wicket of the glade with the first world played');
    await p.inWorld('glade');
    const there = await p.at();
    if (!p.near(there, GLADE_SPAWN)) problems.push(`the glade: she arrived at ${there.x.toFixed(1)},${there.z.toFixed(1)}, not by its wicket (${GLADE_SPAWN.x},${GLADE_SPAWN.z})`);
    // two frames of the glade drawn for its picture and its line of the draw
    await p.g(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r())); }));
    const frame = await p.g(() => ({ calls: __game.renderer.info.render.calls, tris: __game.renderer.info.render.triangles }));
    told.push(`the glade by the network: ${frame.calls} draw calls, ${Math.round(frame.tris / 1000)}k triangles in its frame`);
    await p.page.screenshot({ path: join(shots, 'glade-arrived.png') });
    // the time of day on the glade (src/game/daytime.ts): the morning and the evening where she came, a picture each,
    // no draw more than noon's, then noon again (tools/world-pass.mjs hoursOfDay)
    {
      const frames = (n) => p.g((k) => new Promise((r) => { let i = k; const f = () => (--i > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }), n);
      const hours = await hoursOfDay({ g: p.g, shot: (n) => p.page.screenshot({ path: join(shots, `glade-${n}.png`) }), gameSeconds: () => frames(20) }, 'the glade');
      problems.push(...hours.problems);
      if (hours.line) told.push(hours.line);
    }
    if (!(await p.button(GLADE_WICKET, true))) throw new Error('the glade: no action button at its wicket home');
    await p.settledHub();
    const back = await p.at();
    if (!p.near(back, HUB_BACK)) problems.push(`the hub: back from the glade she stands at ${back.x.toFixed(1)},${back.z.toFixed(1)}, not by its wicket (${HUB_BACK.x.toFixed(1)},${HUB_BACK.z.toFixed(1)})`);
    told.push('there and back by the network: the hub\'s wicket to the glade, its wicket home');

    // ---- 2. without the network: downloaded while the hub was played ----
    await p.until(async () => (await __game.worlds.status('glade')) === 'ready', null, 'the glade was not downloaded while the hub was played', 180000);
    // the page of the network closed first: its own loads in the background would fail as the network goes
    await p.page.close();
    await ctx.setOffline(true);
    const q = await pageOf(ctx, 'without the network');
    await q.start('hub');
    await q.settledHub();
    if (!(await q.g(() => navigator.onLine === false))) problems.push('without the network: the page says it is online');
    if (!(await q.button(HUB_WICKET, true))) throw new Error('without the network: no action button at the wicket of the glade');
    await q.inWorld('glade');
    await q.page.screenshot({ path: join(shots, 'glade-offline.png') });
    told.push('without the network: the glade from the cache');
  } finally { await ctx.close(); }

  // ---- 3. the first world not played: the wicket is shut ----
  const shut = GROUPS.grown.save();
  shut.worlds.fairy.final = false;
  const ctx3 = await ctxOf(shut);
  try {
    const p = await pageOf(ctx3, 'the first world not played');
    await p.start('hub');
    await p.settledHub();
    if (await p.button(HUB_WICKET, false)) problems.push('the hub: the wicket of the glade has an action button with the first world not played');
    else told.push('the first world not played: the wicket shut');
  } finally { await ctx3.close(); }
  // ---- 4. the first world's wicket: there, and home is where she came from ----
  const ctx4 = await ctxOf(GROUPS.grown.save());
  try {
    const p = await pageOf(ctx4, 'from the first world');
    await p.start('fairy');
    await p.settled('fairy');
    if (!(await p.g(() => !!__game.scene.getObjectByName('glade-wicket')))) problems.push('the first world: no wicket of the glade');
    // she stands a little back from it on the path, the wicket in the frame (its picture, for the claim)
    await p.g(([x, z]) => { __game.teleport(x, z); }, [FAIRY_BACK.x + 1.2, FAIRY_BACK.z - 2]);
    await p.g(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r())); }));
    await p.page.screenshot({ path: join(shots, 'fairy-wicket.png') });
    if (!(await p.button(FAIRY_WICKET, true))) throw new Error('the first world: no action button at the wicket of the glade with it played');
    await p.inWorld('glade');
    if (!(await p.button(GLADE_WICKET, true))) throw new Error('the glade (from the first world): no action button at its wicket home');
    await p.settled('fairy');
    const back = await p.at();
    if (!p.near(back, FAIRY_BACK)) problems.push(`the first world: back from the glade she stands at ${back.x.toFixed(1)},${back.z.toFixed(1)}, not by its wicket (${FAIRY_BACK.x},${FAIRY_BACK.z})`);
    else told.push('the first world\'s wicket: to the glade, and home to the first world by its wicket');
  } finally { await ctx4.close(); }

  // ---- 5. the room of the family's house ----
  const roomState = () => ({
    shown: __game.scene.getObjectByName('family-room')?.visible === true,
    supper: __game.scene.getObjectByName('family-room-supper')?.visible === true,
    calls: __game.renderer.info.render.calls,
    button: document.querySelector('#btnAct:not(.hidden)')?.textContent?.trim() ?? null,
  });
  const drawn = (p) => p.g(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r())); }));
  const ctx5 = await ctxOf(GROUPS.grown.save());
  try {
    const p = await pageOf(ctx5, 'the house of the family');
    await p.start('glade');
    await p.settled('glade');
    if (!(await p.button(HOUSE_DOOR, true))) throw new Error('the glade: no action button at the door of the family\'s house');
    await p.until(() => __game.hero.root.position.z < -140 && !__game.busy, null, 'she was not taken into the room');
    await drawn(p);
    const inside = await p.g(roomState);
    if (!inside.shown || inside.supper) problems.push(`the room: ${inside.shown ? 'the table is laid with no supper' : 'it is not shown'}`);
    if (inside.calls > ROOM_CALLS) problems.push(`the room: ${inside.calls} draw calls in its frame, at most ${ROOM_CALLS}`);
    await p.page.screenshot({ path: join(shots, 'house-room.png') });
    await p.g(() => __game.familyRoom.supper(true));
    await drawn(p);
    const laid = await p.g(roomState);
    if (!laid.supper || laid.calls > inside.calls + 2) problems.push(`the room at supper: plates ${laid.supper ? 'shown' : 'not shown'}, ${laid.calls} draw calls against ${inside.calls}`);
    await p.page.screenshot({ path: join(shots, 'house-supper.png') });
    await p.g(() => __game.familyRoom.supper(false));
    if (!(await p.button(HOME_START, true))) throw new Error('the room: no action button at its door');
    await p.until(() => __game.hero.root.position.z > -20 && !__game.busy, null, 'she did not come out of the room');
    await drawn(p);
    const out = await p.g(roomState), at = await p.at();
    if (out.shown || !p.near(at, HOUSE_DOOR, 3)) problems.push(`out of the room: at ${at.x.toFixed(1)},${at.z.toFixed(1)}, the room ${out.shown ? 'still shown' : 'hidden'}`);
    told.push(`the house: in by its door, ${inside.calls} draw calls inside (${laid.calls} with supper laid), out by its own`);
  } finally { await ctx5.close(); }
  // a day that begins at home: what the launch finds in the save
  const home = GROUPS.grown.save();
  home.lastWorld = 'glade';
  home.worlds.glade = { quests: {}, flags: {}, ...(home.worlds.glade ?? {}), pos: [HOME_START.x, HOME_START.z] };
  const ctx6 = await ctxOf(home);
  try {
    const p = await pageOf(ctx6, 'a day that begins at home');
    await p.page.goto(`${url}?debug&q=2`);
    await p.page.locator('#play').waitFor({ state: 'visible', timeout: T(240000) }); /* clock: page-load */
    await p.g(() => __game.ach.hold());
    await p.page.click('#play');
    await p.settled('glade');
    await drawn(p);
    const start = await p.g(roomState), at = await p.at();
    if (!start.shown || !p.near(at, HOME_START) || start.button !== 'Вийти') problems.push(`a day that begins at home: at ${at.x.toFixed(1)},${at.z.toFixed(1)}, the room ${start.shown ? 'shown' : 'hidden'}, the button ${start.button}`);
    else told.push('a save whose place is HOME_START launches straight into the room, «Вийти» by her');
    // the camera comes from the start screen to its place behind her: the picture once it has had 3 s of game time
    const t0 = await p.g(() => __game.time);
    await p.until((t) => __game.time - t >= 3, t0, 'the game stood still after the launch');
    await p.page.screenshot({ path: join(shots, 'house-launch.png') });
  } finally { await ctx6.close(); }
  return { problems, told };
}

// alone: node tools/glade-pass.mjs <url of a served published build>
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { chromium } = await import('playwright-core');
  const { chromePath, GL_ARGS } = await import('./chrome.mjs');
  const browser = await chromium.launch({ executablePath: chromePath(), args: GL_ARGS });
  try {
    const { problems, told } = await gladePass(browser, process.argv[2], join(process.cwd(), 'shots-e2e', 'worlds-published', 'glade'));
    for (const t of told) console.log(`[glade] ${t}`);
    for (const p of problems) console.log(`[glade] FAILED: ${p}`);
    process.exitCode = problems.length ? 1 : 0;
  } finally { await browser.close(); }
}
