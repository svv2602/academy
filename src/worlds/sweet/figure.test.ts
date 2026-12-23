// Pastila's figurine (./figure.ts, ./figure-play.ts, PLAY-62): its places on the square, the picture of the day and the
// presses to it, the halves meeting across the seam, and the play - it grows as she comes, turns, the picture whole once.
import { offers } from '../../game/offers';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import type { WorldScope } from '../../game/scope';
import {
  FIGURE_AT, FIGURE_MARK, FIGURE_MATCHED, GROW_R, GROW_S, HALF_AT, OBSTACLES, PICTURES, PICTURE_COLOR, SEAM, SHOW_R, SIDE, TURN_AT, TURN_S,
  cutHalf, dayPicture, figureGeometry, frontSide, halfGeometry, startTurns,
} from './figure';
import { CAROUSEL, EASEL, FOUNTAIN, MYSTERY_SPOTS, SPAWN, TREE_ARCH, ZONES } from './layout';
import { colliders } from './terrain';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<typeof import('../../core/audio')>()), sfx: () => {}, speaking: () => false }));
vi.mock('../../game/say-later', () => ({ calmScreen: (_g: unknown, canMove: boolean) => canMove }));
const { createFigurePlay, figureEpisode } = await import('./figure-play');

const PASTILA = { x: ZONES.square.x + 2.5, z: ZONES.square.z - 3 };
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const colours = (geo: THREE.BufferGeometry) => {
  const c = geo.getAttribute('color'), out = new Set<string>();
  for (let i = 0; i < c.count; i++) out.add(new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString());
  return out;
};
const hex = (s: string) => new THREE.Color(s).getHexString();

describe('the figurine\'s places', () => {
  it('figurine, tablet, Pastila from left to right as seen from the way in; the fronts in one plane facing it', () => {
    expect(FIGURE_AT.x).toBeLessThan(HALF_AT.x);
    expect(HALF_AT.x).toBeLessThan(PASTILA.x - 1);
    expect(SPAWN.z).toBeGreaterThan(FIGURE_AT.z);                          // the way in is before their fronts (+z)
    expect(HALF_AT.z + 0.04).toBeCloseTo(FIGURE_AT.z + SIDE / 2, 6);       // the tablet's front (its slab 0.08) = the pedestal's
    expect(SEAM.x).toBeGreaterThan(FIGURE_AT.x + SIDE / 2);
    expect(SEAM.x).toBeLessThan(HALF_AT.x - SIDE / 2);
  });

  it('the button stands before the seam, out of the reach of Pastila\'s talk; clear of the square\'s things', () => {
    expect(dist(TURN_AT, PASTILA)).toBeGreaterThan(3.5);
    expect(TURN_AT.z).toBeGreaterThan(SEAM.z + 1.5);
    for (const [name, p, r] of [['fountain', FOUNTAIN, 5], ['carousel', CAROUSEL, CAROUSEL.r + 3], ['easel', EASEL, 4], ['arch', TREE_ARCH, 6]] as const) {
      expect(dist(FIGURE_AT, p), name).toBeGreaterThan(r);
      expect(dist(TURN_AT, p), name).toBeGreaterThan(r);
    }
    for (const m of MYSTERY_SPOTS) { expect(dist(m, FIGURE_AT)).toBeGreaterThan(3); expect(dist(m, TURN_AT)).toBeGreaterThan(2.5); }
    // its obstacles keep her off the pedestal and the tablet, never off the button
    for (const o of OBSTACLES) expect(dist(o, TURN_AT)).toBeGreaterThan(o.r + 1);
    expect(GROW_R).toBeGreaterThan(dist(TURN_AT, FIGURE_AT) + 1);
    expect(SHOW_R).toBeLessThan(dist(FIGURE_AT, ZONES.town));
  });
});

describe('the picture of the day', () => {
  it('the same all day; 1 to 3 presses away as a visit begins, and those presses make it whole', () => {
    const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
    const pics = new Set<string>(), needs = new Set<number>();
    for (const day of days) {
      expect(dayPicture(day)).toBe(dayPicture(day));
      pics.add(dayPicture(day));
      const t0 = startTurns(day), want = PICTURES.indexOf(dayPicture(day));
      const need = [1, 2, 3].find((n) => frontSide(t0 + n) === want);
      expect(need, day).toBeDefined();
      expect(frontSide(t0)).not.toBe(want);
      needs.add(need!);
    }
    expect([...pics].sort()).toEqual([...PICTURES].sort());
    expect([...needs].sort()).toEqual([1, 2, 3]);
  });

  it('a quarter turn brings the next side round: side i faces the front after -i turns', () => {
    expect([0, 1, 2, 3, 4, 5].map(frontSide)).toEqual([0, 3, 2, 1, 0, 3]);
  });
});

describe('the halves of the pictures', () => {
  it('a symmetric outline cut in two: each half on its side of x = 0, half the area', () => {
    const area = (p: THREE.Vector2[]) => Math.abs(THREE.ShapeUtils.area(p));
    const sq = [new THREE.Vector2(-1, -1), new THREE.Vector2(1, -1), new THREE.Vector2(1, 1), new THREE.Vector2(-1, 1)];
    const l = cutHalf(sq, true), r = cutHalf(sq, false);
    expect(l.every((p) => p.x <= 1e-9) && r.every((p) => p.x >= -1e-9)).toBe(true);
    expect(area(l)).toBeCloseTo(2, 6);
    expect(area(r)).toBeCloseTo(2, 6);
  });

  it('the figurine: one mesh of colours by vertex, every picture on its side; the tablet: the day\'s picture only', () => {
    const fig = figureGeometry();
    expect(fig.index).toBeNull();
    for (const p of PICTURES) expect(colours(fig), p).toContain(hex(PICTURE_COLOR[p]));
    fig.computeBoundingBox();
    expect(fig.boundingBox!.min.y).toBeCloseTo(0, 5);
    expect(fig.boundingBox!.max.y).toBeGreaterThan(1.3);
    expect(fig.boundingBox!.max.y).toBeLessThan(1.8);
    for (const p of PICTURES) {
      const half = halfGeometry(p);
      expect(colours(half), p).toContain(hex(PICTURE_COLOR[p]));
      for (const o of PICTURES.filter((x) => x !== p)) expect(colours(half), `${p}: ${o}`).not.toContain(hex(PICTURE_COLOR[o]));
      half.dispose();
    }
    fig.dispose();
  });

  it('the front side\'s half and the tablet\'s meet across the seam: a picture whole, a few centimetres between them', () => {
    const fig = figureGeometry(), half = halfGeometry('star'), star = hex(PICTURE_COLOR.star);
    const xs = (geo: THREE.BufferGeometry, at: number, front: number) => {
      const pos = geo.getAttribute('position'), col = geo.getAttribute('color'), out: number[] = [];
      for (let i = 0; i < pos.count; i++) {
        if (new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)).getHexString() === star && pos.getZ(i) > front) out.push(at + pos.getX(i));
      }
      return out;
    };
    // the star is side 0: the front with no turn; its half's right edge, the tablet's half's left edge
    const left = xs(fig, FIGURE_AT.x, SIDE / 2 - 0.01), right = xs(half, HALF_AT.x, 0.03);
    expect(left.length && right.length).toBeTruthy();
    const gap = Math.min(...right) - Math.max(...left);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(0.06);
    expect((Math.max(...left) + Math.min(...right)) / 2).toBeCloseTo(SEAM.x, 2);
    fig.dispose(); half.dispose();
  });
});

describe('the play of the figurine', () => {
  const build = (quests: number) => {
    colliders.length = 0;
    const ws = defaultWorld();
    ws.quests.pastila = quests;
    const scene = new THREE.Scene(), hero = new THREE.Vector3(TURN_AT.x, 0, TURN_AT.z), said: string[] = [];
    let cheers = 0;
    const g = {
      scene, groundY: () => 0, hero: { root: { position: hero } }, persist: () => {}, sparks: { burst: () => {} },
      speech: { line: (k: string) => { said.push(k); return Promise.resolve(); } },
    } as unknown as Game;
    const play = createFigurePlay({ g, ws, due: () => (ws.quests.pastila ?? 0) >= 3, cheer: () => { cheers++; } }, { own: () => {} } as unknown as WorldScope);
    const meshes = () => scene.children.filter((o) => (o as THREE.Mesh).isMesh && o.visible).map((o) => o.name).sort();
    const run = (s: number, canMove = false) => { for (let t = 0; t < s; t += 0.05) play.update(0.05, canMove); };
    return { ws, play, hero, said, meshes, run, cheers: () => cheers };
  };

  it('before Pastila\'s chain is done: nothing drawn, no obstacle, no button', () => {
    const { play, meshes, run } = build(2);
    run(2);
    expect([meshes(), colliders.length, play.spot.on()]).toEqual([[], 0, false]);
  });

  it('her chain done: two meshes near the square, none away; it grows in game time as she comes near, then the button', () => {
    const { play, hero, meshes, run } = build(3);
    hero.set(ZONES.town.x, 0, ZONES.town.z);
    run(0.2);
    expect(meshes()).toEqual([]);
    expect(play.debug.state().grown).toBe(false);
    hero.set(TURN_AT.x, 0, TURN_AT.z);
    run(GROW_S / 2);
    expect(meshes()).toEqual(['pastila-figure', 'pastila-half']);
    expect([play.debug.state().grown, play.spot.on()]).toEqual([false, false]);
    run(GROW_S / 2 + 0.1);
    expect([play.debug.state().grown, play.spot.on()]).toEqual([true, true]);
    expect(colliders).toHaveLength(2);
  });

  it('the presses the day asks turn it to the picture whole: the mark, Pastila\'s clap and word, the button off for the visit', () => {
    const { ws, play, said, run, cheers } = build(3);
    run(GROW_S + 0.1);
    const need = play.debug.state().need;
    expect(need).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < need; i++) {
      expect(play.debug.state().matched, `press ${i + 1}`).toBe(false);
      play.spot.run();
      expect(play.spot.on()).toBe(false);                     // off while it turns
      run(TURN_S + 0.1);
    }
    const s = play.debug.state();
    expect([s.matched, s.front, s.need, s.presses]).toEqual([true, s.picture, 0, need]);
    expect(ws.marks?.[FIGURE_MARK]?.v).toBe(FIGURE_MATCHED);
    expect(cheers()).toBe(1);
    expect(said).toContain('pastila_figure_done');
    expect(play.spot.on()).toBe(false);
  });

  it('a side that does not match does nothing: no mark, no word', () => {
    const { ws, play, said, run } = build(3);
    run(GROW_S + 0.1);
    if (play.debug.state().need > 1) { play.spot.run(); run(TURN_S + 0.1); }
    expect(ws.marks?.[FIGURE_MARK]).toBeUndefined();
    expect(said).not.toContain('pastila_figure_done');
  });

  it('the episode for the walkthrough: kind "turn", its place, its words, the point it looks at', () => {
    const { play } = build(3);
    const ep = figureEpisode(play, () => 0);
    expect([ep.id, ep.kind, ep.values, ep.lines]).toEqual([FIGURE_MARK, 'turn', [FIGURE_MATCHED], { ask: 'pastila_figure_ask', done: 'pastila_figure_done' }]);
    expect(ep.meet).toEqual({ x: TURN_AT.x, z: TURN_AT.z });
    expect(ep.look).toEqual({ x: SEAM.x, y: SEAM.up, z: SEAM.z });
  });

  it('Pastila asks for it once she is near and free; on the road to what has just opened she waits', () => {
    const { play, said, run } = build(3);
    let road = true;
    offers.on = true; offers.reset(); offers.read({ save: () => null, busy: () => false, road: () => road });
    run(GROW_S + 1, true);
    expect(play.debug.state().asked).toBe(false);
    road = false;
    run(1, true);
    expect(said).toEqual(['pastila_figure_ask']);
    offers.reset(); offers.read({ save: () => null, busy: () => false });
  });
});
