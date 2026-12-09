import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { facets, mat } from '../../core/style';
import type { Game } from '../../game/context';
import { perform } from '../../game/hero-acts';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { canCook, cook, treatsOf } from './kitchen-rules';

/**
 * The kitchen of «Моя галявина» (the customer's word of 2026-12-09: «ок, делаем сразу все пункты по максимуму»;
 * building-and-farm-recommendations §3, the furniture's part in the farm): at a table standing on her plot, with crops in
 * the store, the action button «Приготувати» - she makes a treat at it (COOK_COST crops, ./kitchen-rules.ts), and a pie
 * stands on that table while she has treats. A guest (./visitors.ts) or a pet of a world (./pet-feed.ts) is treated with
 * one by «Пригостити». The place keeps only how many treats she has (`treats`).
 */

/** m: «Приготувати» shows with her this near a table's middle (the nearest table is the one). */
export const COOK_REACH = 1.5;

export interface Kitchen {
  readonly spot: Spot;
  /** Each frame: the pie on its table while she has treats. */
  update(): void;
  /** The walkthrough's levers (`__game.kitchen`, ?debug only). */
  readonly levers: { treats(): number; cook(): string[] | null; pie(): boolean };
}

export function createKitchen(g: Game, scope: WorldScope, tables: () => THREE.Vector3[]): Kitchen {
  const ws = g.ws as unknown as Record<string, unknown>;
  // the pie: a plate, a crust and a rose top - one group, the shared materials of the style
  const pie = new THREE.Group();
  pie.name = 'glade-pie';
  const n = facets(0.3);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.02, n), mat.cloth('white'));
  const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.06, n).translate(0, 0.04, 0), mat.wood('wood'));
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.12, n, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).translate(0, 0.07, 0), mat.cloth('rose'));
  pie.add(plate, crust, top);
  pie.visible = false;
  g.scene.add(pie);
  scope.own(() => { pie.removeFromParent(); for (const m of [plate, crust, top]) m.geometry.dispose(); });
  /** The table the pie stands on (the last she cooked at). */
  let at: THREE.Vector3 | null = null;

  const spotAt = new THREE.Vector3();
  let near: THREE.Vector3 | null = null;
  const spot: Spot = {
    pos: spotAt, r: COOK_REACH, label: 'glade_cook',
    // the nearest table to her while she has crops enough: the spot moves to it here
    on: () => {
      near = null;
      if (!canCook(ws)) return false;
      const p = g.hero.root.position;
      let best = COOK_REACH;
      for (const t of tables()) {
        const d = Math.hypot(t.x - p.x, t.z - p.z);
        if (d < best) { best = d; near = t; spotAt.set(t.x, 0, t.z); }
      }
      return !!near;
    },
    run: () => {
      if (!near || !cook(ws)) return;
      at = near.clone();
      g.persist();
      perform(['Interact', 'PickUp'], near);
      g.sparks.burst(near.clone().setY(near.y + 0.3), '#ffd1ec', 18, 1.6);
      sfx('chime');
    },
  };

  return {
    spot,
    update() {
      const ts = tables(), has = treatsOf(ws) > 0;
      // the pie's table: where she cooked, if it still stands; else the first table of the plot
      const table = at && ts.some((t) => t.distanceTo(at!) < 0.01) ? at : ts[0] ?? null;
      pie.visible = has && !!table;
      if (pie.visible) pie.position.copy(table!);
    },
    levers: { treats: () => treatsOf(ws), cook: () => { const r = cook(ws); if (r) g.persist(); return r; }, pie: () => pie.visible },
  };
}
