// @vitest-environment happy-dom
/**
 * Hide-and-seek with the owlet in the squirrel grove (PLAY-60, ./owlet-hide.ts, ./owlet-play.ts): its three places stand
 * in the grove, clear of the characters, the trees, Pip's notes and the great tree's door; where she meets it for the
 * card is out of every other action button's reach (the card waits while one shows); and a game runs its course - hidden,
 * a sign, found or over - never at the same place twice running.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

import { FRIENDS } from './index';
import { LANDMARKS, ZONES } from './layout';
import { NOTE_PLACES } from './notes';
import { AWAY_R, FOUND_R, OFFER_R, OWLET_HEAP, TRUNK_R, createHide, hidePlaces, nextPlace, type HideHost, type HidePlace } from './owlet-hide';
import { MEET, SHOW_R } from './owlet-play';
import { placeTrees } from './scenery';
import { DOOR_OUT, treeDoorOf } from './tree-room';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** m: an action button of a character shows this near it, a note's this near it (src/game/talk-spot.ts, the notes) - and a margin. */
const REACH = 3;

describe('the places of hide-and-seek in the grove', () => {
  const places = hidePlaces(), shustrik = FRIENDS.find((f) => f.id === 'shustrik')!;

  it('three: the heap, the root, the hollow; the heap where the owlet waited', () => {
    expect(places.map((p) => p.id)).toEqual(['heap', 'root', 'hollow']);
    expect(places[0]).toMatchObject({ x: OWLET_HEAP.x, z: OWLET_HEAP.z });
  });

  it('each in the grove, within the game\'s reach and the shapes\' distance', () => {
    for (const p of places) {
      expect(dist(p, ZONES.grove), p.id).toBeLessThan(AWAY_R - FOUND_R - 1);
      expect(dist(p.mark, ZONES.grove), p.id).toBeLessThan(SHOW_R - 10);
    }
  });

  it('each clear of the squirrel, his tree\'s door, the notes and the trees of the forest', () => {
    const door = treeDoorOf(), trees = placeTrees().trees;
    for (const p of places) {
      expect(dist(p.mark, shustrik), p.id).toBeGreaterThan(REACH);
      expect(dist(p, door.stand), p.id).toBeGreaterThan(2);
      for (const n of NOTE_PLACES) expect(dist(p.mark, n), `${p.id} by ${n.id}`).toBeGreaterThan(REACH);
      // the root and the heap in the open; the hollow on the great tree itself (the grove's landmark)
      if (p.id !== 'hollow') for (const t of trees) expect(dist(p.mark, t), `${p.id} by a tree at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`).toBeGreaterThan(1.6);
    }
  });

  it('each seen from a point of the glade clear of the trees, aside of the line to its sign', () => {
    const trees = placeTrees().trees;
    for (const p of places) {
      for (const t of trees) expect(dist(p.view, t), `${p.id}'s view by a tree`).toBeGreaterThan(1.2);
      expect(dist(p.view, LANDMARKS.grove), p.id).toBeGreaterThan(TRUNK_R + 1);
      expect(dist(p.view, ZONES.grove), p.id).toBeLessThan(AWAY_R - 4);
    }
  });

  it('the hollow on the bark of the great tree, a quarter round from its door, up where a child looks', () => {
    const h = places.find((p) => p.id === 'hollow')!, t = LANDMARKS.grove, door = treeDoorOf();
    expect(dist(h.mark, t)).toBeCloseTo(TRUNK_R, 5);
    const a = Math.atan2(h.mark.x - t.x, h.mark.z - t.z), d = Math.atan2(door.door.x - t.x, door.door.z - t.z);
    expect(Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d)))).toBeCloseTo(Math.PI / 2, 5);
    expect(h.mark.up).toBeGreaterThan(1.2);
    expect(h.mark.up).toBeLessThan(2.2);
  });

  it('where she meets it: near the heap, out of the squirrel\'s talk, the door and the notes', () => {
    expect(dist(MEET, OWLET_HEAP)).toBeLessThan(OFFER_R - 1);
    expect(dist(MEET, shustrik)).toBeGreaterThan(REACH + 2);
    expect(dist(MEET, treeDoorOf().stand)).toBeGreaterThan(DOOR_OUT);
    for (const n of NOTE_PLACES) expect(dist(MEET, n), n.id).toBeGreaterThan(REACH);
    // and none of its places is found from there
    for (const p of hidePlaces()) expect(dist(MEET, p), p.id).toBeGreaterThan(FOUND_R + 0.4);
  });

  it('the shapes of the game are never drawn from the views over the village (the budget of the forest\'s draw calls)', () => {
    for (const z of ['village', 'owl', 'center'] as const) expect(dist(ZONES[z], ZONES.grove), z).toBeGreaterThan(SHOW_R + 10);
  });
});

describe('a game of hide-and-seek', () => {
  const log: string[] = [];
  const host: HideHost = {
    move: (at) => log.push(`move ${at?.id ?? 'back'}`), show: (at, why) => log.push(`${why} ${at.id}`), say: (k) => log.push(k),
    blink: () => log.push('blink'), found: () => log.push('mark'),
  };
  const places = hidePlaces();

  it('never the place of last time', () => {
    for (const last of places.map((p) => p.id)) for (const r of [0, 0.5, 0.99]) expect(nextPlace(places, last, r).id).not.toBe(last);
  });

  it('hidden, a sign, found near its place; back by her side after a while', () => {
    log.length = 0;
    const h = createHide(host, places);
    h.start(0);
    const at = h.at() as HidePlace;
    expect(h.phase()).toBe('hidden');
    expect(log).toEqual(['forest_owlet_go', 'blink', `move ${at.id}`]);
    h.sign();
    expect(log.slice(-2)).toEqual([`sign ${at.id}`, 'forest_owlet_here']);
    expect(h.update(0.1, MEET, false)).toBeNull();
    expect(h.update(0.1, { x: at.x + FOUND_R - 0.1, z: at.z }, false)).toBe('found');
    expect(log.slice(-3)).toEqual([`found ${at.id}`, 'forest_owlet_found', 'mark']);
    for (let i = 0; i < 30; i++) h.update(0.1, at, false);
    expect(h.phase()).toBe('home');
    expect(log.at(-1)).toBe('move back');
    expect(h.last()).toEqual({ end: 'found', signs: 1, place: at.id });
    h.start(0);
    expect(h.at()!.id).not.toBe(at.id);
  });

  it('over as she leaves the grove, or as something else begins', () => {
    const h = createHide(host, places);
    h.start(0.3);
    expect(h.update(0.1, { x: ZONES.grove.x + AWAY_R + 1, z: ZONES.grove.z }, false)).toBe('away');
    expect(h.phase()).toBe('home');
    h.start(0.3);
    expect(h.update(0.1, MEET, true)).toBe('busy');
    h.sign();
    expect(h.last().signs).toBe(0);
  });
});
