import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { PALETTE } from '../../core/style';
import type { Game } from '../../game/context';
import { shapeGeometry } from '../../game/pet-shape';
import { babiesOf } from '../../game/rescued';
import type { WorldScope } from '../../game/scope';
import { seatsOf, type Spot2 } from './baby-homes';

/**
 * The babies saved in «Заповідник» living on «Моя галявина» (PLAY-69; docs/worlds/world-6.md; src/game/rescued.ts): each
 * a figure of our own (src/game/pet-shape.ts), at its place east of the plot or in a pen of a plot (./baby-homes.ts),
 * as the pets of the worlds live here (./pets-here.ts): it turns to her when she is near, a tap - a hop of joy with
 * sparks and a sound. Nothing is written. No shadows: five little figures of one material, a call each.
 */
export interface GladeBabies {
  update(dt: number): void;
  /** A tap near a baby: its hop of joy (true); false - none near. */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  /** The pens standing now (the middles of their cells): the babies move into them, up to three each. */
  pens(at: readonly Spot2[]): void;
  /** The walkthrough's levers (`__game.gladeBabies`, ?debug only). */
  readonly levers: { list(): { id: string; at: [number, number]; inPen: boolean; joys: number }[]; joy(id: string): boolean };
}

/** m tall; s it hops for joy; m it hops up; m/s it walks to a new seat. */
const HEIGHT = 0.45, HOP_S = 0.6, HOP_UP = 0.25, WALK = 0.8;

interface Baby { id: string; mesh: THREE.Mesh; seat: THREE.Vector3; inPen: boolean; heading: number; hop: number; joys: number }

export function createGladeBabies(g: Game, scope: WorldScope, ground: (x: number, z: number) => number): GladeBabies {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const all: Baby[] = [];
  for (const id of babiesOf(g.save)) {
    const geo = shapeGeometry(id, HEIGHT);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `glade-baby:${id}`;
    all.push({ id, mesh, seat: new THREE.Vector3(), inPen: false, heading: -Math.PI / 2, hop: 0, joys: 0 });
    g.scene.add(mesh);
  }
  scope.own(() => { for (const b of all) { b.mesh.removeFromParent(); b.mesh.geometry.dispose(); } mat.dispose(); });

  let pensKey: string | null = null;
  const seat = (pens: readonly Spot2[], now: boolean) => {
    const seats = seatsOf(all.map((b) => b.id), pens);
    for (const b of all) {
      const s = seats[b.id];
      if (!s) continue;
      b.seat.set(s.x, ground(s.x, s.z), s.z); b.inPen = s.inPen;
      if (now) b.mesh.position.copy(b.seat);
    }
  };
  seat([], true);

  const joy = (b: Baby) => {
    b.hop = HOP_S; b.joys++;
    g.sparks.burst(g.above(b.mesh.position, HEIGHT), PALETTE.petal, 14, 2);
    sfx('pop');
  };
  const top = new THREE.Vector3();
  return {
    update(dt) {
      const hp = g.hero.root.position;
      for (const b of all) {
        const p = b.mesh.position, dx = b.seat.x - p.x, dz = b.seat.z - p.z, d = Math.hypot(dx, dz);
        let want = b.heading;
        if (d > 0.02) { const s = Math.min(d, WALK * dt); p.x += (dx / d) * s; p.z += (dz / d) * s; want = Math.atan2(dx, dz); }
        else if (Math.hypot(hp.x - p.x, hp.z - p.z) < 4) want = Math.atan2(hp.x - p.x, hp.z - p.z);
        let turn = want - b.heading; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        b.heading += turn * Math.min(1, dt * 4);
        b.mesh.rotation.y = b.heading;
        const floor = ground(p.x, p.z);
        if (b.hop > 0) { b.hop = Math.max(0, b.hop - dt); p.y = floor + Math.sin((1 - b.hop / HOP_S) * Math.PI) * HOP_UP; } else p.y = floor;
      }
    },
    tap(screenDist) {
      if (g.busy) return false;
      let best: Baby | null = null, bd = g.touch ? 70 : 46;
      for (const b of all) { const d = screenDist(top.copy(b.mesh.position).setY(b.mesh.position.y + HEIGHT * 0.6)); if (d < bd) { bd = d; best = b; } }
      if (!best) return false;
      joy(best);
      return true;
    },
    pens(at) {
      const key = at.map((p) => `${p.x},${p.z}`).join(';');
      if (key === pensKey) return;
      // the first time (as she arrives) they are in their seats already; a pen put later - they walk to it
      seat(at, pensKey === null);
      pensKey = key;
    },
    levers: {
      list: () => all.map((b) => ({ id: b.id, at: [b.mesh.position.x, b.mesh.position.z] as [number, number], inPen: b.inPen, joys: b.joys })),
      joy: (id) => { const b = all.find((x) => x.id === id); if (!b) return false; joy(b); return true; },
    },
  };
}
