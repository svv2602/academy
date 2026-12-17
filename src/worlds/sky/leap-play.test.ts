// @vitest-environment happy-dom
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Game } from '../../game/context';
import { LEAP, leapAt, leapFrame } from './layout';

vi.hoisted(() => { document.body.innerHTML = '<button id="btnJump" class="round"></button><button id="btnBoost" class="round"></button>'; });
vi.mock('../../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));
vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

let createLeap: typeof import('./leap-play').createLeap;
let leapPath: typeof import('./terrain').leapPath;
beforeAll(async () => {
  ({ createLeap } = await import('./leap-play'));
  ({ leapPath } = await import('./terrain'));
});

/** The least of a game the leap reads: the heroine, the cat and the pet, the save, the camera's asks. */
function stub(best?: number) {
  const g = {
    debug: true, busy: false, auto: null, camOverride: null, camPitchMin: null, camLook: null,
    scene: new THREE.Scene(), camera: { aspect: 1.8 }, save: { stars: 0, ...(best ? { leap: { best } } : {}) }, ws: { quests: { chirika: 1 } },
    groundY: () => LEAP.top, above: (p: THREE.Vector3, d: number) => p.clone().setY(p.y + d),
    hero: { root: { position: new THREE.Vector3() }, face: vi.fn(), play: vi.fn() },
    cat: { root: { position: new THREE.Vector3() }, play: vi.fn() },
    sparks: { burst: vi.fn() }, pets: { follower: { root: { position: new THREE.Vector3() } } }, speech: { line: vi.fn(async () => {}) }, addStars: vi.fn(), persist: vi.fn(),
  };
  const cleanups: (() => void)[] = [];
  const leap = createLeap(g as unknown as Game, { own: (f: () => void) => cleanups.push(f) } as never);
  const at = (u: number, w = 0, y = LEAP.top) => { const p = leapAt(u, w); g.hero.root.position.set(p.x, y, p.z); };
  let time = 0;
  const frame = (n = 3, dt = 0.05) => { for (let i = 0; i < n; i++) leap.update(dt, (time += dt), true); };
  /** a jump pressed at `u` of the deck: she leaves the ground in the frame after she stood there. */
  const jumpAt = (u: number) => { at(u); frame(2); g.hero.root.position.y = LEAP.top + 0.1; frame(1); };
  const land = () => { frame(40); };
  return { g, leap, cleanups, at, frame, jumpAt, land };
}

describe('the leap: a play taken from her on the field is hers again', () => {
  it('held by a talk or a task on the field, the play stays and «Назад» is there as soon as the game is free', () => {
    const { g, leap, jumpAt, land, frame } = stub();
    jumpAt(LEAP.line); land();
    expect(leap.debug.state().phase).toBe('field');
    const back = leap.spots[1];
    expect(back.on()).toBe(true);
    g.busy = true; frame(5);
    expect(leap.debug.state().phase).toBe('field');
    expect(back.on()).toBe(false);
    expect(g.camLook).toBeNull();
    g.busy = false; frame(2);
    expect(leap.debug.state().phase).toBe('field');
    expect(back.on()).toBe(true);
    expect(g.camLook).not.toBeNull();
  });

  it('found on the field with no play (the game opened there), the play begins there and «Назад» is there', () => {
    const { leap, at, frame } = stub();
    at(LEAP.fieldFrom + 8);
    frame(2);
    expect(leap.debug.state().phase).toBe('field');
    expect(leap.spots[1].on()).toBe(true);
  });

  it('«Назад» works after the game was held: she slides to the start of the deck', () => {
    const { g, leap, at, frame } = stub();
    at(LEAP.fieldFrom + 8); g.busy = true; frame(3); g.busy = false; frame(2);
    leap.spots[1].run();
    frame(40);
    expect(leap.debug.state().phase).toBe('run');
    expect(leapFrame(g.hero.root.position.x, g.hero.root.position.z).u).toBeCloseTo(1.5, 1);
  });

  it('carried off the field (a teleport, a reload), the play ends', () => {
    const { leap, at, frame } = stub();
    at(LEAP.fieldFrom + 8); frame(2);
    at(-20); frame(2);
    expect(leap.debug.state().phase).toBe('off');
  });
});

describe('the leap: a flight or a way back is led to its end, then the game is let go', () => {
  it('held in the flight, she comes down on the field and the clouds under the flight stay until then', () => {
    const { g, leap, jumpAt, frame } = stub();
    jumpAt(LEAP.line);
    expect(leap.debug.state().phase).toBe('flight');
    g.busy = true; frame(8);
    expect(leap.debug.state().phase).toBe('flight');
    expect(leapPath.leaping).toBe(true);
    frame(30);
    expect(leap.debug.state().phase).toBe('field');
    expect(leapPath.leaping).toBe(false);
    expect(leap.debug.state().flags).toHaveLength(1);
    expect(leapFrame(g.hero.root.position.x, g.hero.root.position.z).u).toBeGreaterThan(LEAP.fieldFrom);
  });

  it('held on the way back, she comes to the deck, and the clouds stay until then', () => {
    const { g, leap, jumpAt, land, frame } = stub();
    jumpAt(LEAP.line); land();
    leap.spots[1].run();
    expect(leap.debug.state().phase).toBe('back');
    g.busy = true; frame(6);
    expect(leap.debug.state().phase).toBe('back');
    expect(leapPath.leaping).toBe(true);
    frame(30);
    expect(leapPath.leaping).toBe(false);
    expect(leapFrame(g.hero.root.position.x, g.hero.root.position.z).u).toBeCloseTo(1.5, 1);
  });
});

describe('the leap: the gold flag is her farthest leap', () => {
  it('stands on her best from the start of the play, and the short leaps of the visit are red', () => {
    const { leap, jumpAt, land, at, frame } = stub(18);
    at(2); frame(2);
    let f = leap.debug.state().flags;
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ gold: true, m: 18, w: 0 });
    jumpAt(LEAP.windowFrom + 0.2); land();
    f = leap.debug.state().flags;
    expect(f).toHaveLength(2);
    expect(f.filter((x) => x.gold)).toHaveLength(1);
    expect(f.find((x) => x.gold)!.m).toBe(18);
    expect(leap.debug.state().lastRecord).toBe(false);
  });

  it('a new best takes the gold flag; no flag of a short leap is gold in a new day', () => {
    const { leap, jumpAt, land, g } = stub(7);
    jumpAt(LEAP.line); land();
    const st = leap.debug.state();
    expect(st.lastRecord).toBe(true);
    expect(st.flags.filter((x) => x.gold)).toHaveLength(1);
    expect(st.flags.find((x) => x.gold)!.m).toBe(st.lastM);
    expect(st.flags).toHaveLength(1);
    expect((g.save as { leap: { best: number } }).leap.best).toBe(st.lastM);
  });

  it('a new best leaves the gold flag of this visit own leap red where it stood', () => {
    const { leap, jumpAt, land, frame } = stub();
    jumpAt(LEAP.windowFrom + 0.2); land();
    const first = leap.debug.state().lastM;
    leap.spots[1].run(); frame(60);
    jumpAt(LEAP.line); land();
    const st = leap.debug.state();
    expect(st.lastRecord).toBe(true);
    expect(st.flags).toHaveLength(2);
    expect(st.flags.filter((x) => x.gold)).toHaveLength(1);
    expect(st.flags.find((x) => x.gold)!.m).toBe(st.lastM);
    expect(st.flags.find((x) => !x.gold)!.m).toBe(first);
  });

  it('the cat and the pet are put by her on the field, not over the clouds', () => {
    const { g, jumpAt, land } = stub();
    jumpAt(LEAP.line); land();
    for (const p of [g.cat.root.position, g.pets.follower.root.position]) {
      const f = leapFrame(p.x, p.z);
      expect(f.u).toBeGreaterThan(LEAP.fieldFrom);
      expect(Math.abs(f.w)).toBeLessThan(LEAP.fieldW / 2);
    }
  });
});
