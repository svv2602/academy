import * as THREE from 'three';
import { SPAWN } from './layout';
import { BILBERRY, WICKER, WICKER_DARK, buildSeasonPack, placeAt as m4, seasonPart as part, sunflowerParts } from '../../game/season-things';

/**
 * «Моя галявина» in the summer indeed (WORLD-31; the customer 2026-12-12: «да, добавляем летние детали после весны и
 * осени - можно менять лето»; docs/worlds/seasons.md «Облик по местах»: «огород в плодах»): a corner of the summer left
 * of where she arrives - three sunflowers, two tomato bushes in fruit and a basket of the garden's vegetables - one pack,
 * one draw call, no shadow (src/game/season-things.ts, the sunflowers the same as the first world's and the hub's).
 * Off the plots, the wicket and the way, the guests' and the pets' places, the trees, stones and bushes of the meadow
 * (./summer-look.test.ts). The plots and what she grows are never touched. The place's season is the summer always
 * (src/game/season.ts READY): the corner stands only in the summer of the calendar (`summerThings`).
 */
export const GLADE_SUMMER = { x: -6.2, z: 1, r: 1.4 } as const;
/** m: its collider (the sunflowers and the bushes; the basket stands inside). */
export const GLADE_SUMMER_BLOCK = 1.0;

const TOMATO = '#e0402e', TOMATO_DARK = '#c2321f', LEAF = '#4f9a3c', LEAF_DARK = '#3d8133', CARROT = '#f08a24', TOP = '#5aa646', CUCUMBER = '#3f8f3a';

type Y = (x: number, z: number) => number;

/** A tomato bush at x, z: mounds of leaves on a stake, red tomatoes hanging over them. */
function tomatoParts(out: THREE.BufferGeometry[], x: number, y: number, z: number, k: number) {
  out.push(part(new THREE.CylinderGeometry(0.02, 0.025, 0.9, 5), WICKER_DARK, m4(x, y + 0.45, z)));
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + k, h = 0.25 + i * 0.15;
    out.push(part(new THREE.IcosahedronGeometry(0.2 - i * 0.02, 0), i % 2 ? LEAF_DARK : LEAF, m4(x + Math.cos(a) * 0.08, y + h, z + Math.sin(a) * 0.08, a, 1.2, 0.8, 1.1)));
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996 + k, h = 0.3 + (i % 3) * 0.17;
    out.push(part(new THREE.SphereGeometry(0.06, 8, 6), i % 2 ? TOMATO : TOMATO_DARK, m4(x + Math.cos(a) * 0.2, y + h, z + Math.sin(a) * 0.2)));
  }
}

/** A basket of the garden's vegetables at x, z: carrots with their tops, cucumbers, tomatoes. */
function basketParts(out: THREE.BufferGeometry[], x: number, y: number, z: number, facing: number) {
  out.push(part(new THREE.CylinderGeometry(0.34, 0.26, 0.24, 14, 1, true), WICKER, m4(x, y + 0.12, z, facing)));
  out.push(part(new THREE.CircleGeometry(0.33, 14).rotateX(-Math.PI / 2), WICKER_DARK, m4(x, y + 0.19, z, facing)));
  out.push(part(new THREE.TorusGeometry(0.33, 0.025, 4, 12, Math.PI), WICKER_DARK, m4(x, y + 0.22, z, facing)));
  out.push(part(new THREE.TorusGeometry(0.34, 0.03, 4, 14), WICKER_DARK, m4(x, y + 0.24, z, 0, 1, 1, 1, Math.PI / 2)));
  for (let i = 0; i < 4; i++) {
    const a = facing + i * 1.6, cx = x + Math.cos(a) * 0.15, cz = z + Math.sin(a) * 0.15;
    // a carrot lying across the basket, its green top out of it
    out.push(part(new THREE.ConeGeometry(0.045, 0.3, 6).rotateZ(Math.PI / 2), CARROT, m4(cx, y + 0.25, cz, a)));
    out.push(part(new THREE.OctahedronGeometry(0.06, 0).scale(0.6, 1.4, 0.6), TOP, m4(cx + Math.cos(a) * 0.17, y + 0.3, cz - Math.sin(a) * 0.17)));
  }
  for (let i = 0; i < 3; i++) {
    const a = facing + 0.8 + i * 2.1;
    out.push(part(new THREE.CapsuleGeometry(0.04, 0.16, 2, 6).rotateZ(Math.PI / 2), CUCUMBER, m4(x + Math.cos(a) * 0.1, y + 0.27, z + Math.sin(a) * 0.1, a)));
    out.push(part(new THREE.SphereGeometry(0.055, 8, 6), i % 2 ? TOMATO : TOMATO_DARK, m4(x + Math.cos(a + 1) * 0.2, y + 0.27, z + Math.sin(a + 1) * 0.2)));
  }
  // a few bilberries for the colour of the first world's basket
  for (let i = 0; i < 5; i++) out.push(part(new THREE.OctahedronGeometry(0.035, 0), BILBERRY, m4(x + Math.cos(i * 2.4) * 0.06, y + 0.3, z + Math.sin(i * 2.4) * 0.06)));
}

/** Lays the corner of the summer; `block(x, z, r)` gets its collider. Returns the pack. */
export function buildGladeSummer(scene: THREE.Scene, groundY: Y, block: (x: number, z: number, r: number) => void): THREE.Mesh {
  const out: THREE.BufferGeometry[] = [];
  const { x, z } = GLADE_SUMMER;
  // facing where she arrives and walks from (./layout.ts SPAWN): the sunflowers' faces and the basket to her way in
  const face = Math.atan2(SPAWN.x - x, SPAWN.z - z), fx = Math.sin(face), fz = Math.cos(face), sx = Math.cos(face), sz = -Math.sin(face);
  // the sunflowers behind, in a row across her look
  [1.3, 1.15, 1.0].forEach((h, i) => {
    const px = x - fx * 0.55 + sx * (i - 1) * 0.45, pz = z - fz * 0.55 + sz * (i - 1) * 0.45;
    sunflowerParts(out, px, groundY(px, pz), pz, h, face + (i - 1) * 0.2);
  });
  // the tomato bushes either side, the basket in front
  for (const [d, k] of [[-0.85, 0], [0.85, 1.3]] as const) {
    const tx = x + sx * d + fx * 0.05, tz = z + sz * d + fz * 0.05;
    tomatoParts(out, tx, groundY(tx, tz), tz, k);
  }
  const bx = x + fx * 0.45, bz = z + fz * 0.45;
  basketParts(out, bx, groundY(bx, bz), bz, face);
  block(x, z, GLADE_SUMMER_BLOCK);
  return buildSeasonPack(scene, out, 'glade-summer-pack');
}
