// The block "path" of the walkthrough: what comes next is never silent and never a surprise (the customer's word of
// 2026-12-22: «все 4 пункта»). Online only (it goes to «Моя галявина», a downloaded world). It plays with the levers of the
// game's own hints let go - the guard of the offers, the nudge after a stand-still, the errands of the day -, which every
// other block has held under ?debug. In order:
//   1. the picture after the final (src/game/explore-lead.ts): the fairies done, no piece set, today's errand waiting and
//      another offer just made - the cat's word of the picture comes all the same, the sparkles lead to its piece and not to
//      the errand's asker; the picture set - the same with the way to the Tree, where its arch has woken;
//   2. the nudge after a stand-still (src/game/idle-lead.ts) in every place: after the final - the picture; by the Tree - the
//      dozing arch, or a world not played to its end; the first morning at home and on the glade - the road; an ordinary day
//      on the glade - silence;
//   3. the hub before the first world is done: a tap on the ground by the magic board does not open it, its button stays; a
//      walk through the fairies' open arch goes to the fairies, and coming back does not send her in again;
//   4. Pip's meeting (src/game/pip-told.ts): three lines, then she is free; the rest of his story waits.
// What fails is gathered and told at the end, each under its number. The save is taken whole before and given back whole
// after; the page is left at its start screen.

import { hubSettled } from './world-pass.mjs';

/** Every word the nudge can choose (src/game/idle-lead.ts idleWord). */
const WAY_WORDS = ['go_next', 'left_before_final', 'explore_picture', 'explore_woke', 'hub_picture', 'tree_calls'];

export async function pathBlock(x) {
  const { page, g, gameUntil, shot, calm, tapOn, T, touch, framesDrawn } = x;
  const left = [], told = [];
  const base = page.url();
  const tapAt = async (px, py) => { if (touch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py); }; /* clock: input-event */
  /** The page opened anew in `world` with the save as `change` leaves it. */
  const enter = async (world, change, arg) => {
    // (in the game's save and on the device both: leaving the page writes the game's over the device's)
    await g(([src, a]) => {
      const fix = new Function('s', 'a', `return (${src})(s, a)`);
      fix(__game.save, a);
      const s = JSON.parse(localStorage.getItem('amw-save') || '{}'); fix(s, a); localStorage.setItem('amw-save', JSON.stringify(s));
      sessionStorage.setItem('amw-errand-let', '1');
    }, [change.toString(), arg ?? null]);
    await page.goto(`${base}${base.includes('?') ? '&' : '?'}world=${world}`);
    await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
    await g(() => { __game.ach.hold(); const s = document.createElement('style'); s.textContent = '#tuneBtn, #tune { display: none !important; }'; document.head.append(s); });
    // every line of a voice from the very start of the game, in its order: on a slow machine a short scene (Pip's meeting)
    // begins and ends before this function gives the page back - it waits for her to be free
    await g(() => {
      const heard = window.__heard = [], play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        const m = /([^/]+)\.mp3/.exec(decodeURIComponent(this.src));
        if (m) heard.push({ line: m[1].split('@')[0], time: __game.time });
        return play.call(this);
      };
    });
    await tapOn('#play');
    if (!(await gameUntil((w) => __game.world === w && !__game.transitioning, world, 60))) throw new Error(`path: "${world}" did not come`);
    if (await gameUntil(() => __game.flyoverPlayer?.active === true, null, 2)) await g(() => __game.flyoverPlayer.skip());
    if (!(await gameUntil(() => !__game.busy, null, 60))) throw new Error(`path: she is not free in "${world}"`);
  };
  /** The save of the fairies done and the picture not begun; the hub seen, Pip met. */
  const done = (s) => {
    const w = s.worlds.fairy; w.final = true;
    for (const k of Object.keys(w.flags)) if (k === 'easel' || k.startsWith('pic_') || k.startsWith('explore_') || k.startsWith('errand_')) delete w.flags[k];
    w.found = []; delete w.marks; delete s.freeArches; delete s.worlds.forest;
    s.worlds.hub = { quests: {}, final: false, starsTaken: [], flags: { toured: true }, pos: null };
    s.pip = { met: true, pieces: [], cap: 'purple' };
  };
  /** She stands still for the time of the nudge: what the cat was asked to say in it - its word, or null. */
  const stood = async () => {
    await gameUntil(() => !__game.speaking && !(__game.waiting ?? []).length, null, 30);
    return g(async (words) => {
      // the words of the way whose clip started (another word of the cat may come meanwhile: not the nudge's)
      const count = (k) => Object.entries(window.__starts).filter(([n]) => n === k || n.endsWith(`/${k}`)).reduce((a, [, c]) => a + c, 0);
      const before = words.map(count), t0 = __game.time;
      const now = () => words.filter((k, i) => count(k) > before[i]);
      __game.idle.on();
      let skipped = false;
      await new Promise((r) => { const f = () => {
        if (!skipped && __game.time - t0 > 0.5) { __game.idle.skip?.(20); skipped = true; }
        if (now().length || __game.time - t0 > (__game.idle.skip ? 8 : 28)) r(); else requestAnimationFrame(f);
      }; f(); });
      const all = now();
      __game.idle.off();
      return all.length ? all.join(', ') : null;
    }, WAY_WORDS);
  };
  const nudge = async (where, want) => {
    const got = await stood();
    if (got !== want) left.push(`2. ${where}: twenty seconds of standing still bring ${got ? `"${got}"` : 'silence'}, ${want ? `"${want}"` : 'silence'} expected`);
    return got === want;
  };
  /** A point on the ground on the screen. */
  const onScreen = (at) => g(([px, pz]) => { const p = new __game.THREE.Vector3(px, 0, pz).project(__game.camera); return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight, front: p.z < 1 }; }, at);
  /** She walks towards `to` for real, "forward" held, until `pred` or `seconds` of game time. */
  const walk = async (to, pred, seconds) => {
    await page.keyboard.down('KeyW');
    try {
      return await g(([to, src, most]) => new Promise((r) => {
        const t0 = __game.time, hp = __game.hero.root.position, ok = new Function(`return (${src})()`);
        const f = () => { __game.cam.yaw = Math.atan2(-(to.x - hp.x), -(to.z - hp.z)); if (ok()) r(true); else if (__game.time - t0 > most) r(false); else requestAnimationFrame(f); };
        f();
      }), [to, pred.toString(), seconds]);
    } finally { await page.keyboard.up('KeyW'); }
  };
  const saved0 = await g(() => localStorage.getItem('amw-save'));
  try {
    // ---- 1. the picture after the final, before every other offer ----
    await enter('fairy', done);
    await g(() => { __game.offers.on(); __game.offers.take('card'); });
    const said = await gameUntil(() => [...__game.later.said, ...__game.later.atOnce].includes('explore_picture'), null, 40);
    if (!said) left.push('1. an offer made just before holds the word of the picture back: not said in 40 s of game time');
    const at = await g(() => ({ due: __game.errands.state().due, goal: __game.guide.goal(), asker: __game.errands.where().asker, lead: __game.explore.lead().leading,
      pieces: __game.collect.items.filter((i) => i.kind === 'piece' && !i.taken).map((i) => [i.x, i.z]) }));
    if (!at.due) left.push(`1. no errand waits, the order cannot be seen: ${JSON.stringify(at)}`);
    if (at.goal || !at.lead || !at.pieces.some(([px, pz]) => Math.hypot(at.lead.x - px, at.lead.z - pz) < 0.5)) left.push(`1. with the picture left undone the sparkles lead to ${JSON.stringify(at.goal ?? at.lead)} (the errand's asker: ${JSON.stringify(at.asker)}), not to a piece`);
    if (said) told.push('the word of the picture comes with another offer just made, the sparkles lead to its piece while an errand waits');
    // ---- 2. the nudge ----
    let all = await nudge('after the final', 'explore_picture');
    // the picture set, its arch not seen yet, the errand still waiting: to the Tree, by the cat's word too
    await enter('fairy', (s) => { s.worlds.fairy.flags.easel = true; s.worlds.fairy.flags.explore_woke = true; });
    const woken = await g(() => ({ due: __game.errands.state().due, goal: __game.guide.goal(), asker: __game.errands.where().asker, lead: __game.explore.lead().leading }));
    if (!woken.due) left.push(`1. the picture set: no errand waits, the order cannot be seen: ${JSON.stringify(woken)}`);
    if (woken.goal || !woken.lead) left.push(`1. with the picture set the sparkles lead to ${JSON.stringify(woken.goal ?? woken.lead)} (the errand's asker: ${JSON.stringify(woken.asker)}), not to the Tree`);
    all = (await nudge('the picture set', 'explore_woke')) && all;
    await enter('hub', done);
    all = (await nudge('by the Tree, an arch dozing', 'hub_picture')) && all;
    await enter('hub', (s) => { s.worlds.fairy.final = false; s.pip.met = false; });
    all = (await nudge('by the Tree, the fairies not done', 'go_next')) && all;
    // ---- 3. the board and the arch, the first world not done ----
    const board = await g(() => { const b = __game.hub.board(); return { x: b.x, z: b.z }; });
    // 5 m from it on the Tree's side, looking past it
    await g(([bx, bz]) => { const x = bx * 0.45 + 2, z = bz * 0.45; __game.teleport(x, z); const yaw = Math.atan2(-(bx - x), -(bz - z)); __game.cam.yaw = yaw; __game.hero.heading = yaw + Math.PI; __game.hero.root.rotation.y = yaw + Math.PI; }, [board.x, board.z]);
    await framesDrawn(5);
    await calm();
    const p = await onScreen([board.x, board.z]);
    if (!p.front) throw new Error(`path: the board is not on the screen: ${JSON.stringify(p)}`);
    await tapAt(p.x + 30, p.y + 20);
    if (await gameUntil(() => __game.busy || !!document.querySelector('#board:not(.hidden) .bd-card'), null, 6)) left.push('3. a tap on the ground by the magic board opened its card before the first world was done');
    else {
      await g(([bx, bz]) => __game.teleport(bx - 1, bz - 1), [board.x, board.z]);
      if (!(await gameUntil(() => !document.querySelector('#btnAct').classList.contains('hidden'), null, 5))) left.push('3. the button of the magic board is gone');
      else told.push('a tap by the magic board does not open it before the first world is done, its button stays');
    }
    await enter('hub', () => {});
    const arch = await g(() => __game.hub.portals()[0]);
    await g((a) => __game.teleport(a.x * 0.6, a.z * 0.6), arch);
    await calm();
    if (!(await walk({ x: arch.x * 1.3, z: arch.z * 1.3 }, () => __game.transitioning || __game.world !== 'hub', 6))) left.push('3. she walked through the open arch of the fairies and nothing happened');
    else {
      if (!(await gameUntil(() => __game.world === 'fairy' && !__game.transitioning && !__game.busy, null, 60))) left.push(`3. the walk through the fairies' arch did not bring her to the fairies but to "${await g(() => __game.world)}"`);
      if ((await g(() => __game.travel('hub'))) !== true) throw new Error('path: the way back to the hub was refused');
      if (!(await gameUntil(hubSettled, null, 60))) throw new Error('path: the hub did not settle');
      if (await gameUntil(() => __game.transitioning || __game.world !== 'hub', null, 3)) left.push('3. back in the hub she was sent through the arch again');
      else told.push('a walk through the open arch goes to its world, coming back does not send her in again');
    }
    // ---- 4. Pip's meeting ----
    await enter('hub', (s) => { s.worlds.fairy.final = true; s.pip = { met: false, pieces: [], cap: 'purple' }; });
    // judged by what is left of it, not by catching it under way (see enter): he is met, she is free, the lines heard
    if (!(await gameUntil(() => __game.save.pip.met && !__game.hub.pip()?.meeting && !__game.busy, null, 120))) throw new Error(`path: Pip's meeting did not come to its end: ${JSON.stringify(await g(() => ({ ...__game.hub.pip(), busy: __game.busy, heard: window.__heard })))}`);
    const met = await g(() => ({ time: __game.time, told: __game.save.pip.told ?? [], lines: window.__heard.filter((h) => h.line.startsWith('pip_')) }));
    const lines = met.lines.map((h) => h.line).join(', '), seconds = met.lines.length ? (met.time - met.lines[0].time).toFixed(0) : '0';
    if (lines !== 'pip_arrive, pip_cat_who, pip_cat_hello') left.push(`4. Pip's meeting said "${lines}" in ${seconds} s: his arrival and the cat's two lines expected, the rest of his story later`);
    else if (!met.told.includes('meet_1')) left.push('4. the first part of his story is not marked told');
    else told.push(`Pip's meeting is three lines (${seconds} s), the rest of his story waits for his requests`);
    // ---- 2. the nudge at home: the first morning, then an ordinary day ----
    const today = await g(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    await enter('glade', (s, day) => { s.home = { day, first: true, greeted: true }; (s.worlds.glade ??= { quests: {}, final: false, starsTaken: [], flags: {}, pos: null }).pos = null; }, today);
    all = (await nudge('the first morning on the glade', 'go_next')) && all;
    await enter('glade', (s, day) => { s.home = { day, first: true }; }, today);
    // into the room (leaving a page writes the place she stood at, so the save cannot put her there); mum and dad speak first,
    // then the sparkles have a goal - the room's own door
    await g(() => __game.teleport(0, -150));
    if (!(await gameUntil(() => { const at = __game.guide.goal(); return !!at && at.z < -140; }, null, 90))) left.push(`2. the first morning in the room: no goal at its door after the parents' words, but ${JSON.stringify(await g(() => __game.guide.goal()))}`);
    if ((await g(() => __game.hero.root.position.z)) > -140) throw new Error('path: she is not in the room');
    all = (await nudge('the first morning in the room', 'go_next')) && all;
    if (await g(() => __game.scene.getObjectByName('guide-beacon')?.visible)) left.push('2. the beam of the goal stands in the room, before the camera');
    await shot('path-room');
    await enter('glade', (s, day) => { s.home = { day, greeted: true }; s.worlds.glade.pos = null; }, today);
    all = (await nudge('an ordinary day on the glade', null)) && all;
    if (all) told.push('twenty seconds of standing still: the picture after the final, the way to the Tree once it is set, the dozing arch or the open world by the Tree, the road of the first morning in the room and on the glade, silence on an ordinary day');
  } finally {
    await g((s) => { sessionStorage.removeItem('amw-errand-let'); if (s === null) localStorage.removeItem('amw-save'); else localStorage.setItem('amw-save', s); }, saved0).catch(() => {});
    await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
  }
  if (left.length) throw new Error(`path:\n  ${left.join('\n  ')}`);
  console.log(`path: ${told.join('; ')}`);
}
