// @vitest-environment happy-dom
/**
 * The party after a world's final (./final-party.ts) with the real lead after the final (./explore-lead.ts), the real
 * flight (./star-flight-play.ts) and the real finale of the Fairy Kingdom (src/worlds/fairy/shrine.ts), frame by frame in
 * the order of ./loop.ts. Whatever becomes of the party - flown, landed by the cross, refused, the world left -, the
 * word of the picture is said exactly once, and never before the party is over.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sound = vi.hoisted(() => ({ left: 0 }));
const bubbles = vi.hoisted(() => ({ off: 0 }));
vi.mock('../core/audio', () => ({ speaking: () => sound.left > 0, sfx: () => {} }));
vi.mock('../ui/ui', () => ({ el: { joy: document.createElement('div'), btnJump: document.createElement('div'), btnDown: document.createElement('div') }, hideAnswers: () => {}, bubble: (k: unknown) => { if (k === null) bubbles.off++; }, setAct: () => {}, showClose: () => {}, fanfare: () => Promise.resolve() }));
vi.mock('../ui/record-caption', () => ({ showRecordCaption: () => {} }));
const card = vi.hoisted(() => ({ log: [] as string[] }));
vi.mock('./stops', async (real) => ({ ...(await real<typeof import('./stops')>()), stopPoint: (w: string) => { card.log.push(`card:${w}`); return Promise.resolve(); } }));

import { defaultSave, worldState } from '../core/save';
import { createFinale, type Shrine } from '../worlds/fairy/shrine';
import { knowWorlds, knownWorlds, type ArtifactWorld } from './artifacts';
import type { Game } from './context';
import { afterFinale, installExploreLead } from './explore-lead';
import { LONGEST_S, NEAR_M, OPEN_S, PARTY_WORD, partyHold, partyOf, standFor } from './final-party';
import { offers } from './offers';
import { dayKey } from './playtime';
import { calmScreen } from './say-later';
import { createStarFlight } from './star-flight-play';
import { SPOKEN, STRINGS, addStrings } from '../ui/strings';
import { strings as FAIRY } from '../worlds/fairy/strings';
import { pictureNow } from '../ui/explore-word';

const known = knownWorlds();
beforeEach(() => { sound.left = 0; card.log.length = 0; partyHold.held = false; offers.reset(); });
afterEach(() => { knowWorlds(known); document.body.innerHTML = ''; offers.reset(); });

const PICTURE = 'explore_picture', WOKE = 'explore_woke', DT = 0.1, SAYS = 2;
addStrings(FAIRY, true);
const collect: ArtifactWorld['collect'] = { items: [{ kind: 'piece' }, { kind: 'piece' }], picture: { image: 'story/p', cols: 2, rows: 1 } };
const WORLDS: ArtifactWorld[] = [{ id: 'fairy', shelf: 0, secrets: ['s1'], collect }, { id: 'forest', shelf: 1, secrets: ['t1'], collect }, { id: 'sea', shelf: 2, secrets: ['u1'], collect }, { id: 'sky', shelf: 3, secrets: ['v1'], collect }, { id: 'hub' }];

/** The game with the flight of the world `id` (`flies` - the world has one), its frame in the order of ./loop.ts. */
function game(id = 'fairy', { flies = true, set = false, flownToday = false, record = false } = {}) {
  knowWorlds(WORLDS);
  document.body.innerHTML = '<div id="hud"></div>';
  const save = defaultSave(), ws = worldState(save, id), said: string[] = [], owned: (() => void)[] = [];
  if (set) ws.flags.easel = true;
  if (flownToday) ws.marks = { fly: { v: 'flown', day: dayKey(new Date()) } };
  save.records = { flower: record ? 0 : 99 };
  let stars = 0;
  const waiting: { key: string; still?: () => boolean; then?: (said: boolean) => void }[] = [];
  const over: string[] = [];   // the words begun while another still sounds
  const says = (k: string) => { if (sound.left > 0) over.push(k); said.push(k); sound.left = SAYS; };
  const heard: (() => void)[] = [];
  const hero = { root: new THREE.Object3D(), model: new THREE.Object3D(), heading: 0, play: () => {} };
  const items = [{ kind: 'piece', pos: new THREE.Vector3(20, 0, 0), taken: false }];
  const g = {
    worldId: id, save, ws, busy: false, paused: false, auto: null, finale: 0, started: () => true, persist: () => {}, fault: () => {}, refreshHud: () => {},
    speech: { line: (k: string) => { says(k); return new Promise<void>((r) => { heard.push(r); }); }, later: (key: string, _h: number, o: { still?: () => boolean; then?: (s: boolean) => void } = {}) => { if (!waiting.some((w) => w.key === key)) waiting.push({ key, ...o }); } },
    hero, cat: { play: () => {} }, cam: { focus: null, yaw: 0, target: new THREE.Vector3() }, scene: new THREE.Scene(), groundY: () => 0, above: () => new THREE.Vector3(), sparks: { burst: () => {} },
    addStars: (n: number) => { stars += n; }, collect: { items, unfound: () => items.map((i) => i.pos) }, easel: { goal: () => null },
  };
  const G = g as unknown as Game;
  const lead = installExploreLead(G, { treeWay: () => new THREE.Vector3(-9, 0, -9) });
  const scope = { own: (f: () => void) => owned.push(f), on: () => () => {}, timeout: () => {}, wait: () => Promise.resolve() };
  const at = { x: 0, y: 2, z: 0, heading: 0 }, us = [0.3, 0.5, 0.7];
  const path = { arcAt: () => ({ ...at, rx: 1, rz: 0 }), placeOf: () => at, rings: () => us.map((u) => ({ ...at, u })) };
  const flight = flies ? createStarFlight({ g: G, ws }, scope as never, { mark: 'fly', path, ringAt: us, ringOff: [0, 0, 0], at: new THREE.Vector3(), r: 2, label: 'flower_go' as never, record: 'flower' }) : null;
  hero.root.position.set(17, 0, 0);
  const frame = async () => {
    if (sound.left > 0 && (sound.left -= DT) <= 0) { sound.left = 0; heard.splice(0).forEach((r) => r()); }
    const canMove = !g.busy, party = partyOf(G);
    flight?.update(DT);
    party?.update(DT, canMove);
    if (calmScreen(G, canMove) && !party?.on() && sound.left === 0 && waiting.length) { const w = waiting.shift()!; const go = w.still?.() ?? true; if (go) says(w.key); w.then?.(go); }
    lead.update(DT, canMove);
    for (let k = 0; k < 12; k++) await Promise.resolve();
  };
  const run = async (s: number) => { for (let i = 0; i < Math.round(s / DT); i++) await frame(); };
  /** The final's last scene, the party, the word - as the forest ends (`afterFinale`). */
  const finish = async (free = 'forest_free') => { ws.final = true; void afterFinale(G, () => Promise.resolve(), free as never); await frame(); };
  const leave = () => { owned.splice(0).forEach((f) => f()); };
  const count = (k: string) => said.filter((x) => x === k).length;
  return { G, g, ws, save, said, over, lead, flight, scope, run, frame, finish, leave, count, phase: () => partyOf(G)?.state().phase, go: (x: number) => hero.root.position.set(x, 0, 0), stars: () => stars };
}
type Bench = ReturnType<typeof game>;
/** To the end of the flight under way; what is said on the way. */
const flyDown = async (h: Bench) => { for (let i = 0; i < 400 && h.g.busy; i++) await h.frame(); };

describe('the party after the final, whatever becomes of it: the word of the picture once, never before its end', () => {
  const ENDS: Record<string, (h: Bench) => Promise<void>> = {
    'flown to the end': async (h) => { h.flight!.spots[0].run(); await flyDown(h); },
    'the cross right after she took off': async (h) => { h.flight!.spots[0].run(); await h.run(0.3); h.flight!.debug.land(); await flyDown(h); },
    'taken off while the call still sounds': async (h) => { h.flight!.spots[0].run(); await flyDown(h); },
    'a talk instead': async (h) => { h.g.busy = true; await h.run(5); expect(h.count(PICTURE), 'nothing is said into her talk').toBe(0); h.g.busy = false; },
    'nothing for OPEN_S': async (h) => { await h.run(OPEN_S + SAYS + 1); },
    'she stands by the flower and does not fly': async (h) => { h.go(NEAR_M - 2); await h.run(OPEN_S + 10); expect(h.phase()).toBe('open'); await h.run(LONGEST_S - OPEN_S); },
  };
  for (const [what, end] of Object.entries(ENDS)) for (const world of ['fairy', 'forest']) {
    it(`${what} (${world})`, async () => {
      const h = game(world);
      await h.finish();
      if (what !== 'taken off while the call still sounds') await h.run(SAYS + 0.5); else await h.run(0.3);
      expect(h.said).toEqual([PARTY_WORD]);
      const before = [...h.said];
      expect(before).not.toContain(PICTURE);
      await end(h);
      await h.run(10);
      expect(h.said).toEqual([PARTY_WORD, PICTURE]);
      expect(h.phase()).toBe('idle');
      await h.run(60);
      expect(h.count(PICTURE)).toBe(1);
      expect(h.count(PARTY_WORD), 'she is not asked twice').toBe(1);
    });
  }

  it('the world left in the middle of the party: nothing is said after her; back again - the word of the picture once, no party', async () => {
    for (const where of ['due', 'open', 'air'] as const) {
      const h = game();
      let scene = () => {};
      let done = false;
      h.ws.final = true;
      void afterFinale(h.G, () => new Promise<void>((r) => { scene = r; }), 'free' as never).then(() => { done = true; });
      await h.run(1);
      expect([h.phase(), h.said], where).toEqual(['due', []]);
      if (where !== 'due') { scene(); await h.run(SAYS + 1); }
      if (where === 'air') { h.flight!.spots[0].run(); await h.run(2); }
      expect(h.phase()).toBe(where);
      h.leave(); h.g.busy = false; h.g.worldId = 'hub'; sound.left = 0;
      scene();
      await h.run(5);
      expect(h.said.filter((k) => k !== PARTY_WORD), where).toEqual([]);
      expect(partyOf(h.G)).toBeUndefined();
      expect(done, 'nothing of the final is left waiting').toBe(true);
      h.g.worldId = 'fairy'; await h.run(20);
      expect(h.said.filter((k) => k !== PARTY_WORD), where).toEqual([PICTURE]);
    }
  });

  it('the last scene broken: no party, the word of the picture as ever', async () => {
    const h = game(); h.ws.final = true;
    await afterFinale(h.G, () => Promise.reject(new Error('broken')), 'free' as never).catch(() => {});
    await h.run(5);
    expect(h.said).toEqual([PICTURE]);
  });
});

describe('while the party is on', () => {
  it('waits for the last scene and for a quiet screen, then calls once', async () => {
    const h = game(); let scene = () => {};
    h.ws.final = true; void afterFinale(h.G, () => new Promise<void>((r) => { scene = r; }), 'free' as never);
    await h.run(10);
    expect(h.said).toEqual([]);
    h.g.busy = true; scene(); await h.run(3);
    expect(h.said).toEqual([]);
    h.g.busy = false; await h.run(0.3);
    expect(h.said).toEqual([PARTY_WORD]);
  });

  it('one lead: the sparkles to the flower; the picture under the counters and the other offers wait; a tap on the cat says the call', async () => {
    const h = game(); offers.on = true; offers.read({ save: () => ({ worlds: { fairy: { final: true } } }) as never, busy: () => false });
    await h.finish(); await h.run(3);
    const chip = () => { const c = document.getElementById('picleft'); return !!c && !c.classList.contains('hidden'); };
    expect(partyOf(h.G)!.goal()).toMatchObject({ x: 0, z: 0 });
    expect([chip(), pictureNow.key, offers.may('card'), offers.may('word')]).toEqual([false, PARTY_WORD, false, false]);
    h.g.busy = true; await h.run(0.2); h.g.busy = false; await h.run(5);
    expect(partyOf(h.G)!.goal()).toBeNull();
    expect([chip(), pictureNow.key]).toEqual([true, PICTURE]);
  });

  it('the camera is turned to the flower once, as the call begins; the take-off puts the scroll away and leaves the voice', async () => {
    const h = game(), turn = () => (h.G.camTurn ? { ...h.G.camTurn } : null);
    let scene = () => {};
    h.ws.final = true; void afterFinale(h.G, () => new Promise<void>((r) => { scene = r; }), 'free' as never);
    await h.run(2);
    expect(turn(), 'not in the scene').toBeNull();
    scene(); await h.run(0.3);
    expect(turn()).toEqual({ x: 0, z: 0 });
    h.G.camTurn = null; await h.run(10);   // hers from here on: never asked for again
    expect(turn()).toBeNull();
    sound.left = 1; const off = bubbles.off;
    h.flight!.spots[0].run();
    expect([bubbles.off - off, sound.left]).toEqual([1, 1]);
    await flyDown(h); await h.run(10);
    expect(turn()).toBeNull();
  });

  it('under the last scene she is stood with her face and the camera to the thing she flies from', () => {
    const h = game();
    standFor(h.G, { x: 10, z: 0 }, { x: 0, z: 0 });
    const face = h.g.hero.heading, yaw = h.g.cam.yaw;
    expect(h.g.hero.root.position).toMatchObject({ x: 10, z: 0 });
    expect([Math.sin(face), Math.cos(face)].map((v) => Math.round(v))).toEqual([-1, 0]);
    expect([Math.sin(yaw), Math.cos(yaw)].map((v) => Math.round(v)), 'the camera behind her').toEqual([1, 0]);
  });

  it('the record of the flight is said first, then the picture', async () => {
    const h = game('fairy', { record: true });
    await h.finish(); await h.run(3); h.flight!.spots[0].run(); await flyDown(h); await h.run(10);
    expect(h.said).toEqual([PARTY_WORD, 'flight_record', PICTURE]);
    expect(h.over, 'the picture does not cut the record off').toEqual([]);
  });

  it('pays a star a ring though the day\'s first flight is flown; the next one is a flight again', async () => {
    const h = game('fairy', { flownToday: true });
    await h.finish(); await h.run(3); h.flight!.spots[0].run(); await flyDown(h);
    expect(h.stars()).toBe(3);
    await h.run(10); h.flight!.spots[0].run(); await flyDown(h);
    expect(h.stars()).toBe(4);
  });

  it('the picture set before: flown - «walk around», then the portal woken; refused - the portal alone', async () => {
    const a = game('forest', { set: true });
    await a.finish(); await a.run(3); a.flight!.spots[0].run(); await flyDown(a); await a.run(10);
    expect(a.said).toEqual([PARTY_WORD, 'forest_free', WOKE]);
    const b = game('forest', { set: true });
    await b.finish(); await b.run(3); b.g.busy = true; await b.run(1); b.g.busy = false; await b.run(10);
    expect(b.said).toEqual([PARTY_WORD, WOKE]);
  });
});

describe('no party', () => {
  it('a world without a flight ends as before: its word right after the scene', async () => {
    const h = game('sea', { flies: false });
    await h.finish('sea_free'); await h.run(30);
    expect(h.said).toEqual([PICTURE]);
    const s = game('sea', { flies: false, set: true }); s.save.freeArches = true;
    await s.finish('sea_free'); await s.run(30);
    expect(s.said).toEqual(['sea_free']);
  });

  it('only the Fairy Kingdom, the Enchanted Forest and the Sky Islands fly: the sea, the Sweet Land and the reserve have no part in it', () => {
    const files = import.meta.glob('../worlds/*/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const worlds = (re: RegExp) => [...new Set(Object.entries(files).filter(([f, s]) => !f.endsWith('.test.ts') && re.test(s)).map(([f]) => f.split('/')[2]))].sort();
    expect(worlds(/createStarFlight\(/)).toEqual(['fairy', 'forest', 'sky']);
    expect(worlds(/final-party|afterFinale\(/)).toEqual(['fairy', 'forest', 'sky']);
    expect(worlds(/finaleWord\(/)).toEqual(['fairy', 'sea', 'sweet']);
  });

  it('a world finished before: the word as she comes in, no call; held for the walkthrough: as before', async () => {
    const h = game(); h.ws.final = true; await h.run(OPEN_S + 10);
    expect(h.said).toEqual([PICTURE]);
    partyHold.held = true;
    const d = game(); await d.finish('free'); await d.run(10);
    expect(d.said).toEqual([PICTURE]);
  });

  it('its word is a recorded line of the cat', () => {
    expect((STRINGS.uk as Record<string, string>)[PARTY_WORD]).toBe('Свято! Політаймо крізь зіркові кільця!');
    expect(PARTY_WORD in SPOKEN).toBe(true);
  });
});

describe('the finale of the Fairy Kingdom', () => {
  /** The real finale; `away` - the picture set before it, she goes to the Great Tree. */
  async function played(away: boolean) {
    const h = game('fairy', { set: away }), gone: string[] = [];
    const stage = { busy: () => h.g.busy, take: () => { h.g.busy = true; }, release: () => { h.g.busy = false; } };
    const restore = createFinale(h.G, stage as never, { pos: new THREE.Vector3(), update: () => {} } as Shrine, [], h.scope as never,
      () => { card.log.push('story'); return Promise.resolve(); }, () => (away ? () => { gone.push('hub'); h.g.busy = true; h.g.worldId = 'hub'; return Promise.resolve(); } : null));
    void restore();
    await h.run(6);
    return { ...h, gone };
  }

  it('the return of the crystal and the card of the achievement, then the call; flown - the picture', async () => {
    const h = await played(false);
    expect(card.log).toEqual(['story', 'card:finale']);
    expect(h.said).toEqual(['final_text', PARTY_WORD]);
    h.flight!.spots[0].run(); await flyDown(h); await h.run(10);
    expect(h.said).toEqual(['final_text', PARTY_WORD, PICTURE]);
  });

  it('the picture set before: flown - to the Great Tree; refused - the word and the sparkles, she is taken nowhere', async () => {
    const h = await played(true);
    h.flight!.spots[0].run(); await flyDown(h);
    expect(h.gone).toEqual([]);
    await h.run(SAYS + 1);
    expect(h.said).toEqual(['final_text', PARTY_WORD, 'go_tree']);
    expect(h.gone).toEqual(['hub']);
    const r = await played(true);
    r.g.busy = true; await r.run(2); r.g.busy = false; await r.run(20);
    expect(r.said).toEqual(['final_text', PARTY_WORD, WOKE]);
    expect(r.gone).toEqual([]);
  });
});
