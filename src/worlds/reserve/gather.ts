import * as THREE from 'three';
import type { Game } from '../../game/context';
import { shapeGeometry } from '../../game/pet-shape';
import type { WorldScope } from '../../game/scope';
import { FAN_SPOT, LANDS, type LandId, type Place } from './layout';

/**
 * The animals of the five lands coming out to the keeper's house in the finale (docs/worlds/world-6.md «Артефакт и
 * финал мира»): the grown-ups of the babies saved (src/game/rescued.ts) - a hare, a marmot, a gull, a fennec fox and a
 * seal - each walks in from its land to its place in an arc before the house and stays there ever after (the world's
 * `final`). Figures of our own (src/game/pet-shape.ts), one mesh each, no shadow: five draw calls once the world is
 * restored, none before.
 */
export const GATHER: readonly { id: string; land: LandId; at: Place }[] = [
  { id: 'leveret', land: 'forest', at: { x: FAN_SPOT.x - 4.2, z: FAN_SPOT.z - 0.2 } },
  { id: 'marmot', land: 'steppe', at: { x: FAN_SPOT.x - 2.8, z: FAN_SPOT.z + 2.2 } },
  { id: 'gull', land: 'shore', at: { x: FAN_SPOT.x + 2.8, z: FAN_SPOT.z + 2.2 } },
  { id: 'fennec', land: 'desert', at: { x: FAN_SPOT.x + 4.2, z: FAN_SPOT.z - 0.2 } },
  { id: 'seal', land: 'polar', at: { x: FAN_SPOT.x, z: FAN_SPOT.z + 3.4 } },
];
/** m tall; m they walk in from, toward their land; s it takes. */
const HEIGHT = 0.8, FROM = 9, WALK_S = 4;

export interface Gathering {
  /** They walk in now (the finale). */
  come(): void;
  update(dt: number, final: boolean): void;
  /** Where each stands now, and whether it is shown. */
  state(): { id: string; at: [number, number]; shown: boolean }[];
}

export function createGathering(g: Game, scope: WorldScope): Gathering {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  const all = GATHER.map((a) => {
    const mesh = new THREE.Mesh(shapeGeometry(a.id, HEIGHT) ?? new THREE.BufferGeometry(), mat);
    mesh.name = `reserve-gather:${a.id}`; mesh.castShadow = false; mesh.visible = false;
    const l = LANDS[a.land], d = Math.hypot(l.x - a.at.x, l.z - a.at.z) || 1;
    const from = { x: a.at.x + ((l.x - a.at.x) / d) * FROM, z: a.at.z + ((l.z - a.at.z) / d) * FROM };
    g.scene.add(mesh);
    return { ...a, mesh, from };
  });
  scope.own(() => { for (const a of all) { a.mesh.removeFromParent(); a.mesh.geometry.dispose(); } mat.dispose(); });
  let walkT = -1;
  const place = (k: number) => {
    for (const a of all) {
      const x = a.from.x + (a.at.x - a.from.x) * k, z = a.from.z + (a.at.z - a.from.z) * k;
      const hop = k < 1 ? Math.abs(Math.sin(k * Math.PI * 8)) * 0.15 : 0;
      a.mesh.position.set(x, g.groundY(x, z) + hop, z);
      a.mesh.rotation.y = k < 1 ? Math.atan2(a.at.x - a.from.x, a.at.z - a.from.z) : Math.atan2(FAN_SPOT.x - a.at.x, FAN_SPOT.z - 3 - a.at.z);
      a.mesh.visible = true;
    }
  };
  return {
    come() { walkT = 0; place(0); },
    update(dt, final) {
      if (walkT >= 0) { walkT += dt; place(Math.min(1, walkT / WALK_S)); if (walkT >= WALK_S) walkT = -1; return; }
      if (final && !all[0].mesh.visible) place(1);
      if (!final && all[0].mesh.visible) for (const a of all) a.mesh.visible = false;
    },
    state: () => all.map((a) => ({ id: a.id, at: [a.mesh.position.x, a.mesh.position.z] as [number, number], shown: a.mesh.visible })),
  };
}
