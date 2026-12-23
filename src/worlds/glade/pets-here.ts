import * as THREE from 'three';
import { rig, type Rig } from '../../core/assets';
import { sfx } from '../../core/audio';
import { disposeTree } from '../../core/dispose';
import { PALETTE } from '../../core/style';
import { mulberry32 } from '../../core/util';
import { createWorldCache, type WorldStatus } from '../../core/worldcache';
import { Actor } from '../../game/actor';
import type { Game } from '../../game/context';
import { PETS, foundPets, petSpecies, type PetSpecies } from '../../game/pets';
import { shapeGeometry } from '../../game/pet-shape';
import type { WorldScope } from '../../game/scope';
import { PET_ROAM, homeOf, residents } from './pet-homes';

export { PET_HOMES, homeOf, residents } from './pet-homes';

/**
 * The pets of the worlds living on «Моя галявина» (PLAY-66): every pet found (src/game/pets.ts) lives at its place on the
 * meadow (./pet-homes.ts) - but the one that walks after her (the book's choice, as in the hub). A pet is its world's
 * model when that world is in the cache (or the model is the core's: the fawn); else a figure of our own in its
 * colours, so a pet found in a world since cleared away from the phone still lives here. A pet stands at its place,
 * looks about and at her when she is near, potters a step or two; a tap - a hop of joy with sparks and a sound. Nothing
 * is written.
 */

/** A pet's model or its figure, by species; null - neither: it is not shown. */
export type PetLook = { kind: 'model'; rig: Rig } | { kind: 'figure' };

/**
 * The models of the pets found (in the place's load): the core's always, a world's when that world is in the cache
 * (`status` 'ready' or 'core'); one that does not come is a figure. The rigs are the place's: its end frees them.
 */
export async function gladePetModels(found: readonly string[], o: {
  status?: (world: string) => Promise<WorldStatus>;
  load?: (path: string, height: number) => Promise<Rig>;
} = {}): Promise<Record<string, PetLook>> {
  const cache = o.status ? null : createWorldCache();
  const status = o.status ?? ((w: string) => cache!.status(w));
  const load = o.load ?? ((p: string, h: number) => rig(p, h, true));
  const out: Record<string, PetLook> = {};
  await Promise.all(PETS.filter((p) => found.includes(p.id)).map(async (p) => {
    // a figure of our own (`shape`): no file to ask for, the figure stands
    if (p.shape) { out[p.id] = { kind: 'figure' }; return; }
    const here = !p.own || ['ready', 'core'].includes(await status(p.world).catch(() => 'none' as const));
    const got = here ? await load(p.model, p.height).catch((e: unknown) => { console.warn(`the pet "${p.id}" did not load on the glade, a figure stands in:`, e); return null; }) : null;
    if (got) lighten(got, p.lighter ?? 0);
    out[p.id] = got ? { kind: 'model', rig: got } : { kind: 'figure' };
  }));
  return out;
}

/** A model's colours lighter by `by` (PetSpecies.lighter), as src/game/pets.ts does for a world's own load. */
function lighten(r: Rig, by: number): void {
  if (by <= 0) return;
  r.model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) (mat as THREE.MeshStandardMaterial).color?.multiplyScalar(1 + by);
  });
}

interface Resident {
  id: string; sp: PetSpecies; root: THREE.Object3D; actor: Actor | null; home: THREE.Vector3; heading: number; rest: number;
  t: number; until: number; to: THREE.Vector3 | null; hop: number; joys: number;
  /** A meal at a feeder it walks to (./feeders.ts): eaten as it gets there, a hop of joy, then home. */
  meal: (() => boolean) | null;
}

export interface GladePets {
  update(dt: number): void;
  /** A tap near a pet living here: its hop of joy (true); false - none near. */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  /**
   * A pet's house on the plot (./houses.ts): its place becomes the house's door, it goes there and potters about it;
   * null - back to its own place by the arrival (./pet-homes.ts).
   */
  house(id: string, door: { x: number; z: number; facing: number } | null): void;
  /** A pet goes to eat at a feeder (./feeders.ts); false - it is on its way somewhere already, or not here. */
  visit(id: string, at: { x: number; z: number }, eaten: () => boolean): boolean;
  /** The walkthrough's levers (`__game.gladePets`, ?debug only). */
  readonly levers: { list(): { id: string; look: 'model' | 'figure'; at: [number, number]; home: [number, number]; joys: number }[]; joy(id: string): boolean };
}

/** m/s a pet potters; s it hops for joy; m it hops up. */
const POTTER = 0.5, HOP_S = 0.7, HOP_UP = 0.35;

/** `onTapJoy` - a pet tapped and glad: the heart over it (./heart.ts), at the point given. */
export function createGladePets(g: Game, scope: WorldScope, looks: Readonly<Record<string, PetLook>>, ground: (x: number, z: number) => number, onTapJoy?: (above: THREE.Vector3) => void): GladePets {
  const rnd = mulberry32(66);
  const all = new Map<string, Resident>();
  const figures: THREE.Mesh[] = [];
  scope.own(() => {
    for (const r of all.values()) r.root.removeFromParent();
    for (const l of Object.values(looks)) if (l.kind === 'model') disposeTree(l.rig.root);
    for (const f of figures) { f.geometry.dispose(); (f.material as THREE.Material).dispose(); }
  });

  const make = (id: string): Resident | null => {
    const sp = petSpecies(id), look = looks[id];
    if (!sp || !look) return null;
    const h = homeOf(id), rest = sp.fly?.rest ?? 0;
    let root: THREE.Object3D, actor: Actor | null = null;
    if (look.kind === 'model') {
      actor = new Actor(look.rig);
      actor.play(actor.has('Idle') ? 'Idle' : (look.rig.clips.keys().next().value ?? ''));
      root = actor.root;
    } else {
      const fig = new THREE.Mesh(petFigure(id, sp.height), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
      fig.castShadow = true;
      figures.push(fig);
      root = new THREE.Group(); root.add(fig);
    }
    root.name = `glade-pet:${id}`;
    const home = new THREE.Vector3(h.x, ground(h.x, h.z) + rest, h.z);
    root.position.copy(home); root.rotation.y = h.facing;
    return { id, sp, root, actor, home, heading: h.facing, rest, t: 0, until: 2 + rnd() * 4, to: null, hop: 0, joys: 0, meal: null };
  };

  /** Who lives here now: those found but the one walking after her (she may choose another in the book here). */
  let shownFor = '';
  const refresh = () => {
    // (one sent home comes to its place here once it has run off)
    const follows = g.pets?.follower ? (g.save.pet ?? null) : g.pets?.leaving ?? null;
    const want = residents(foundPets(g.save), follows), key = want.join(',');
    if (key === shownFor) return;
    shownFor = key;
    for (const id of want) if (!all.has(id)) { const r = make(id); if (r) all.set(id, r); }
    for (const r of all.values()) {
      const on = want.includes(r.id);
      if (on && !r.root.parent) { r.root.position.copy(r.home); g.scene.add(r.root); }
      if (!on && r.root.parent) r.root.removeFromParent();
    }
  };
  refresh();

  const joy = (r: Resident) => {
    r.hop = HOP_S; r.joys++; r.to = null;
    g.sparks.burst(g.above(r.root.position, r.sp.height * 0.8), PALETTE.petal, 18, 2);
    sfx('pop');
  };
  const top = new THREE.Vector3();
  const face = (r: Resident, x: number, z: number, dt: number) => {
    const want = Math.atan2(x - r.root.position.x, z - r.root.position.z);
    let d = want - r.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    r.heading += d * Math.min(1, dt * 3);
    r.root.rotation.y = r.heading;
  };

  return {
    update(dt) {
      refresh();
      const hp = g.hero.root.position;
      for (const r of all.values()) {
        if (!r.root.parent) continue;
        r.actor?.update(dt);
        r.t += dt;
        const p = r.root.position, floor = ground(p.x, p.z) + r.rest;
        if (r.hop > 0) {
          r.hop = Math.max(0, r.hop - dt);
          p.y = floor + Math.sin((1 - r.hop / HOP_S) * Math.PI) * HOP_UP;
          continue;
        }
        p.y = floor + (r.actor ? 0 : Math.abs(Math.sin(r.t * 2.2)) * 0.02);
        if (Math.hypot(hp.x - p.x, hp.z - p.z) < 4.5 && !r.to) { face(r, hp.x, hp.z, dt); continue; }
        if (r.to) {
          const dx = r.to.x - p.x, dz = r.to.z - p.z, d = Math.hypot(dx, dz);
          face(r, r.to.x, r.to.z, dt);
          if (d < 0.05) {
            r.to = null; r.actor?.play('Idle');
            if (r.meal) { const m = r.meal; r.meal = null; if (m()) joy(r); r.until = r.t + 1.5; r.to = new THREE.Vector3(r.home.x, 0, r.home.z); }
          }
          else { const s = Math.min(d, POTTER * dt); p.x += (dx / d) * s; p.z += (dz / d) * s; }
        } else if (r.t > r.until) {
          r.t = 0; r.until = 3 + rnd() * 5;
          const a = rnd() * Math.PI * 2, d = rnd() * PET_ROAM;
          r.to = new THREE.Vector3(r.home.x + Math.cos(a) * d, 0, r.home.z + Math.sin(a) * d);
          const walk = r.sp.fly?.clip ?? 'Walk';
          if (r.actor?.has(walk)) r.actor.play(walk);
        }
      }
    },
    tap(screenDist) {
      if (g.busy) return false;
      let best: Resident | null = null, bd = g.touch ? 70 : 46;
      for (const r of all.values()) {
        if (!r.root.parent) continue;
        const d = screenDist(top.copy(r.root.position).setY(r.root.position.y + r.sp.height * 0.6));
        if (d < bd) { bd = d; best = r; }
      }
      if (!best) return false;
      joy(best);
      onTapJoy?.(g.above(best.root.position, best.sp.height + 0.3));
      return true;
    },
    visit(id, at, eaten) {
      const r = all.get(id);
      if (!r?.root.parent || r.meal || r.hop > 0) return false;
      r.meal = eaten; r.to = new THREE.Vector3(at.x, 0, at.z);
      const walk = r.sp.fly?.clip ?? 'Walk';
      if (r.actor?.has(walk)) r.actor.play(walk);
      return true;
    },
    house(id, door) {
      const r = all.get(id);
      if (!r) return;
      const h = door ?? homeOf(id), y = ground(h.x, h.z) + r.rest;
      if (Math.hypot(r.home.x - h.x, r.home.z - h.z) < 0.01) return;
      r.home.set(h.x, y, h.z);
      r.to = new THREE.Vector3(h.x, 0, h.z);
      const walk = r.sp.fly?.clip ?? 'Walk';
      if (r.actor?.has(walk)) r.actor.play(walk);
    },
    levers: {
      list: () => [...all.values()].filter((r) => r.root.parent).map((r) => ({ id: r.id, look: r.actor ? 'model' as const : 'figure' as const, at: [r.root.position.x, r.root.position.z] as [number, number], home: [r.home.x, r.home.z] as [number, number], joys: r.joys })),
      joy: (id) => { const r = all.get(id); if (!r?.root.parent) return false; joy(r); return true; },
    },
  };
}

// ---- the figures: a pet in its colours of simple shapes, standing on y 0 facing +z, `height` m tall ----
type Part = [THREE.BufferGeometry, string];
const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, sz).translate(x, y, z);
const cone = (r: number, h: number, x: number, y: number, z: number, tilt = 0): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, 5).rotateZ(tilt).translate(x, y, z);
const stick = (r: number, h: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, h, 5).translate(x, y + h / 2, z);
const eyes = (y: number, z: number, gap: number, r: number): Part[] => [-1, 1].flatMap((s) => [[ball(r, s * gap, y, z), '#ffffff'], [ball(r * 0.55, s * gap, y, z + r * 0.6), '#2b2233']] as Part[]);

/** The figures by species (a unit tall, scaled to the species' height); a species with none - a soft round one. */
const FIGURES: Record<string, () => Part[]> = {
  fawn: () => [
    [ball(0.22, 0, 0.55, 0, 0.9, 0.8, 1.4), '#c8875a'], [ball(0.12, 0, 0.82, 0.3, 1, 1.1, 1.1), '#c8875a'], [ball(0.05, 0, 0.78, 0.43), '#f4e2cc'],
    ...[[-0.1, -0.18], [0.1, -0.18], [-0.1, 0.18], [0.1, 0.18]].map(([x, z]) => [stick(0.03, 0.42, x, 0, z), '#9a6440'] as Part),
    [cone(0.04, 0.12, -0.08, 0.96, 0.27, 0.5), '#9a6440'], [cone(0.04, 0.12, 0.08, 0.96, 0.27, -0.5), '#9a6440'],
    ...[[-0.08, 0.62, 0.05], [0.09, 0.6, -0.1], [-0.05, 0.64, -0.18]].map(([x, y, z]) => [ball(0.03, x, y, z), '#fff4e6'] as Part),
    ...eyes(0.86, 0.37, 0.06, 0.03),
  ],
  owlet: () => [
    [ball(0.34, 0, 0.36, 0, 1, 1.05, 0.95), '#a5795a'], [ball(0.22, 0, 0.32, 0.17, 1, 1.1, 0.6), '#f1e0c6'],
    [cone(0.06, 0.16, -0.18, 0.74, 0, 0.35), '#8a6247'], [cone(0.06, 0.16, 0.18, 0.74, 0, -0.35), '#8a6247'],
    [cone(0.04, 0.08, 0, 0.47, 0.33, Math.PI), '#ffb347'], ...eyes(0.55, 0.27, 0.11, 0.075),
  ],
  bulchik: () => [
    [ball(0.32, 0, 0.42, 0, 1, 0.9, 1.35), '#8fb8e8'], [ball(0.22, 0, 0.34, 0.12, 1.1, 0.7, 1.2), '#e3f0ff'],
    [cone(0.12, 0.26, -0.3, 0.38, 0, 1.3), '#7aa4d8'], [cone(0.12, 0.26, 0.3, 0.38, 0, -1.3), '#7aa4d8'], [cone(0.14, 0.24, 0, 0.5, -0.46, 1.57), '#7aa4d8'],
    ...eyes(0.55, 0.36, 0.13, 0.06),
  ],
  zheleyka: () => [
    [ball(0.4, 0, 0.32, 0, 1, 0.8, 1), '#ff8fc8'], [ball(0.14, -0.14, 0.52, 0.18, 1, 0.6, 0.6), '#ffd1ea'],
    ...eyes(0.42, 0.33, 0.13, 0.065),
  ],
  pushok: () => [
    ...[[0, 0.55, 0, 0.26], [-0.2, 0.5, 0.05, 0.18], [0.2, 0.5, 0.05, 0.18], [0, 0.72, -0.05, 0.18], [0, 0.5, -0.2, 0.2]].map(([x, y, z, r]) => [ball(r, x, y, z), '#ffffff'] as Part),
    [ball(0.13, 0, 0.6, 0.27, 0.9, 1, 1), '#cfc7d6'],
    ...[[-0.12, -0.1], [0.12, -0.1], [-0.12, 0.12], [0.12, 0.12]].map(([x, z]) => [stick(0.035, 0.32, x, 0, z), '#9d93a8'] as Part),
    ...eyes(0.64, 0.37, 0.06, 0.035),
  ],
};

/** The figure of a species: its shapes merged with a colour a vertex, scaled to `height`. */
export function petFigure(id: string, height: number): THREE.BufferGeometry {
  const own = shapeGeometry(id, height);
  if (own) return own;
  const parts = (FIGURES[id] ?? (() => [[ball(0.4, 0, 0.4, 0), '#f4d6ff'], ...eyes(0.5, 0.36, 0.13, 0.06)] as Part[]))();
  const pos: number[] = [], col: number[] = [], c = new THREE.Color();
  for (const [geo, colour] of parts) {
    const p = (geo.index ? geo.toNonIndexed() : geo).getAttribute('position');
    c.set(colour);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingBox();
  const bb = out.boundingBox!, s = height / (bb.max.y - Math.min(0, bb.min.y));
  out.scale(s, s, s);
  out.computeVertexNormals();
  return out;
}
