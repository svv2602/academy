/**
 * The final chapter at the Tree (WORLD-06, ./final.ts): who comes, where each stands, when it is due.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, worldState } from '../../core/save';
import { knowWorlds } from '../../game/artifacts';
import { markBloomed } from '../../game/bloom';
import { strings } from './strings';
import { RESIDENTS, TIMES, archOf, chapterDue, glade, ownFile, placeOf } from './final';
import { ARRIVE_IN, PORTALS, PORTAL_R, TREE } from './layout';
import { treeShape } from './tree-look';

const SHELF = ['fairy', 'forest', 'sea', 'sweet', 'sky'];
knowWorlds(SHELF.map((id, shelf) => ({ id, shelf })));

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const girth = (i: number) => RESIDENTS[i].figure.r;

describe('who comes to the Tree', () => {
  it('five of every world of the shelf, in its order, its first the one who says its thanks', () => {
    expect(RESIDENTS).toHaveLength(25);
    SHELF.forEach((w, shelf) => {
      const of = RESIDENTS.filter((r) => r.world === w);
      expect(of, w).toHaveLength(5);
      expect(of.every((r) => r.shelf === shelf), w).toBe(true);
      expect(of[0].thanks, w).toMatch(/^hub_\w+_thanks$/);
      expect(of.slice(1).every((r) => r.thanks === undefined), w).toBe(true);
      expect(Object.hasOwn(strings.spoken, of[0].thanks!), `${of[0].thanks} is a line of the hub`).toBe(true);
    });
    expect(new Set(RESIDENTS.map((r) => `${r.world}/${r.id}`)).size).toBe(RESIDENTS.length);
  });

  it('the files of the worlds 2-5 are their own; the first world\'s, the queen and the bird are the core\'s', () => {
    expect(RESIDENTS.filter(ownFile).map((r) => r.world)).not.toContain('fairy');
    expect(RESIDENTS.filter(ownFile)).toHaveLength(19);
    for (const r of RESIDENTS.filter(ownFile)) expect(r.look.kind === 'model' && r.look.path.startsWith(`${r.world}/`), r.id).toBe(true);
  });
});

describe('where they stand', () => {
  const places = RESIDENTS.map((_, i) => placeOf(i));

  it('on the glade round the Tree, outside its roots, inside the arches, facing the Tree', () => {
    const roots = Math.max(...treeShape().roots.map((pts) => Math.hypot(pts[pts.length - 1].x, pts[pts.length - 1].z)));
    places.forEach((p, i) => {
      const d = dist(p, TREE);
      expect(d - girth(i), RESIDENTS[i].id).toBeGreaterThan(roots + 0.5);
      expect(d + girth(i), RESIDENTS[i].id).toBeLessThan(PORTAL_R - 0.8);
      expect(Math.abs(Math.atan2(Math.sin(p.facing - Math.atan2(TREE.x - p.x, TREE.z - p.z)), 1))).toBeLessThan(1e-9);
    });
  });

  it('each by its own arch: nearer it than any other arch', () => {
    places.forEach((p, i) => {
      const own = dist(p, archOf(RESIDENTS[i].shelf));
      for (const q of PORTALS) if (q.shelf !== RESIDENTS[i].shelf) expect(own, `${RESIDENTS[i].id} and the arch ${q.shelf}`).toBeLessThan(dist(p, q));
    });
  });

  it('clear of one another, of the cauldron, the board, the beds and the stump', () => {
    for (let i = 0; i < places.length; i++) {
      for (let j = i + 1; j < places.length; j++) expect(dist(places[i], places[j]) - girth(i) - girth(j), `${RESIDENTS[i].id} and ${RESIDENTS[j].id}`).toBeGreaterThan(0.4);
      for (const t of glade()) expect(dist(places[i], t) - girth(i) - t.r, `${RESIDENTS[i].id} and ${t.what}`).toBeGreaterThan(0.3);
    }
  });

  it('off the spot where she stands coming in through any arch', () => {
    for (const q of PORTALS) {
      const at = { x: Math.sin(q.facing) * (PORTAL_R - ARRIVE_IN), z: Math.cos(q.facing) * (PORTAL_R - ARRIVE_IN) };
      places.forEach((p, i) => expect(dist(p, at) - girth(i), `${RESIDENTS[i].id} by the arch ${q.shelf}`).toBeGreaterThan(1.2));
    }
  });
});

describe('when it is due', () => {
  const done = (n: number) => { const s = defaultSave(); SHELF.slice(0, n).forEach((w) => { worldState(s, w).final = true; }); return s; };

  it('with all five artifacts back and the Tree not in bloom: once', () => {
    expect([0, 1, 4].map((n) => chapterDue(done(n)))).toEqual([false, false, false]);
    const s = done(5);
    expect(chapterDue(s)).toBe(true);
    markBloomed(worldState(s, 'hub'), '2026-12-05');
    expect(chapterDue(s)).toBe(false);
  });

  it('its times are short: the residents out within half a minute of game time', () => {
    expect(TIMES.light + 4 * TIMES.world + 4 * TIMES.next + TIMES.walk).toBeLessThan(15);
    expect(TIMES.bloom + TIMES.home).toBeLessThan(8);
  });
});
