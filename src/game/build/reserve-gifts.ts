/**
 * The pieces of «Заповідник» for the building (docs/worlds/world-6.md «Украшения для лавки и дома»; the lead's task of
 * 2026-12-14 on the customer's «Украшения заповедника»): a piece of «Моя галявина» for every baby saved - one a land, by
 * the resident whose chain saves it (src/worlds/reserve/rescued.ts). Shapes of our own, no file. Given as the gifts of the
 * seasons are (`payReserveGifts`, ../gifts.ts: on every load, once each - `parts` only grows) and shown on the same card
 * «Подарунок для галявини!» at her next entry to the glade. On the bar they are one family, «Заповідник», in the tab of
 * the yard. The ids have no «_» (a colour after it would be read, ./pieces.ts `tintOf`).
 */
import * as THREE from 'three';
import { PALETTE } from '../../core/style';
import type { BabyId } from '../rescued';
import { ball, box, coloured, gem, merge, post, type Part } from './parts';

/** The pieces, by the lands' order: the forest, the steppe, the shore, the desert, the polar land. */
export const RESERVE_SHAPES = ['trailcam', 'burrow', 'reeds', 'cactus', 'floe'] as const;
export type ReserveShape = (typeof RESERVE_SHAPES)[number];
/** The piece each baby saved brings: the one of its land. */
export const RESERVE_GIFT: Readonly<Record<BabyId, ReserveShape>> = {
  leveret: 'trailcam', marmot: 'burrow', gull: 'reeds', fennec: 'cactus', seal: 'floe',
};
/**
 * Their family on the bar (./mode.ts familyOf): the pen's (🐾, the reserve's own piece), one button for the six, in the
 * garden's tab - the yard's has no room for one more button on a phone (the walkthrough's bar measure).
 */
export const RESERVE_FAMILY = 'pen';
/**
 * What a piece does on the plot (./pieces.ts ROLE): the cactus and the floe stand in her way as a bench; the camera on
 * its post, the burrow and the reeds in nobody's way (`decor`, as the seasons' low ones).
 */
export const RESERVE_ROLE: Readonly<Record<ReserveShape, string>> = {
  trailcam: 'decor', burrow: 'decor', reeds: 'decor', cactus: 'bench', floe: 'bench',
};
/** The height of each in its column (./roof.ts TALL). */
export const RESERVE_TALL: Readonly<Record<ReserveShape, number>> = {
  trailcam: 1.1, burrow: 0.56, reeds: 1.05, cactus: 1.15, floe: 0.66,
};

export const isReserveShape = (s: string): s is ReserveShape => (RESERVE_SHAPES as readonly string[]).includes(s);

const P = PALETTE;
const EARTH = '#a9875a', EARTH_DARK = '#7b5f3c', HOLE = '#3a2c1e', SOUSLIK = '#d9b07a', SOUSLIK_BELLY = '#f2dcb4';
const REED = '#8fae4a', REED_DARK = '#6d8c34', CATTAIL = '#7a4f2e', WATER = '#6cb8ea', FROG = '#6fc25a';
const CACTUS = '#5fa652', CACTUS_DARK = '#4a8a40', SAND = '#ecd29a', POT = '#d9814f', BLOOM = '#ff8fb8';
// the ice, its snow and the chick's belly bluish grey, not white: lit near-white goes over the bloom's threshold (0.9) and
// glows in a halo at q2 that swallows the chick (as the reserve's white residents, dimmed the same way)
const ICE = '#b4cddd', ICE_DEEP = '#8fb2cc', SNOW = '#c9d5e0', PENGUIN = '#2f3440', BEAK = '#ffb04a', BELLY = '#d2d6dc';
const CAM = '#4c6b3c', CAM_DARK = '#34492a', LENS = '#1f2a33';

/** A cylinder from its foot at y, of radius r and height h, at (x, z): a stem, a trunk of a cactus. */
const stem = (r: number, h: number, x: number, y: number, z: number, colour: string, seg = 8) =>
  coloured(new THREE.CylinderGeometry(r, r, h, seg).translate(x, y + h / 2, z), colour);
/** A thin blade leaning from (x, 0, z): a reed's leaf. */
const blade = (h: number, x: number, z: number, lean: number, turn: number, colour: string) =>
  coloured(new THREE.ConeGeometry(0.025, h, 3).translate(0, h / 2, 0).rotateZ(lean).rotateY(turn).translate(x, 0, z), colour);

/** The geometry of a piece, as ./pieces.ts `shapeGeometry` gives it: its foot at 0 in its cell of a metre, facing +z. */
export function reserveGeometry(shape: ReserveShape): { body: THREE.BufferGeometry } {
  switch (shape) {
    case 'trailcam': {
      // the trail camera of the forest on its post: a green box with a round lens and a little red light, a strap
      // round the post, a tuft of grass at its foot
      return { body: merge([post(0.05, 1.0, 0, 0, 0, P.woodDark), box(0.2, 0.06, 0.2, 0, 0, 0, EARTH_DARK),
        box(0.3, 0.36, 0.2, 0, 0.72, 0.1, CAM), box(0.32, 0.05, 0.22, 0, 0.92, 0.1, CAM_DARK),
        coloured(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0.86, 0.22), LENS),
        coloured(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10).rotateX(Math.PI / 2).translate(0, 0.86, 0.25), P.sky),
        gem(0.022, 0.1, 0.98 - 0.2, 0.21, '#e0404f'),
        box(0.22, 0.05, 0.12, 0, 0.66, -0.02, CAM_DARK),
        ...[-0.12, 0.1, 0.02].map((x, i) => blade(0.22 + i * 0.05, x, 0.12 - i * 0.08, (i - 1) * 0.35, i, P.leaf))]) };
    }
    case 'burrow': {
      // the souslik's burrow of the steppe: a low mound of earth with a dark hole, the souslik standing up in it,
      // its little paws on its chest; two tufts of feather grass beside it
      return { body: merge([
        coloured(new THREE.SphereGeometry(0.42, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), EARTH),
        coloured(new THREE.CylinderGeometry(0.15, 0.17, 0.04, 10).translate(0, 0.18, 0.1), HOLE),
        ball(0.09, 0, 0.3, 0.1, SOUSLIK, 1, 1.4, 0.9), ball(0.06, 0, 0.29, 0.17, SOUSLIK_BELLY, 1, 1.3, 0.6),
        ball(0.07, 0, 0.47, 0.11, SOUSLIK), ball(0.03, 0, 0.45, 0.17, SOUSLIK_BELLY),
        gem(0.013, -0.03, 0.5, 0.17, P.ink), gem(0.013, 0.03, 0.5, 0.17, P.ink), gem(0.01, 0, 0.465, 0.19, P.ink),
        ...[-0.05, 0.05].map((x) => ball(0.025, x, 0.53, 0.09, SOUSLIK)),
        ...[-0.04, 0.04].map((x) => ball(0.022, x, 0.36, 0.19, SOUSLIK)),
        ...[[-0.34, -0.12], [0.32, -0.18]].flatMap(([x, z]) => [-0.4, 0, 0.4].map((l, i) => blade(0.34 + i * 0.04, x, z, l, i, '#d8cf8a')))]) };
    }
    case 'reeds': {
      // a clump of reeds of the shore by a little pool: blades, three cattails, a frog sitting on the pool's edge
      const blades: Part[] = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, r = 0.12 + (i % 3) * 0.04;
        blades.push(blade(0.7 + (i % 4) * 0.08, Math.cos(a) * r - 0.08, Math.sin(a) * r - 0.1, (i % 2 ? 1 : -1) * 0.18, a, i % 2 ? REED : REED_DARK));
      }
      return { body: merge([
        coloured(new THREE.CylinderGeometry(0.4, 0.42, 0.04, 12).translate(0, 0.02, 0), EARTH),
        coloured(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 12).translate(0.12, 0.045, 0.14), WATER),
        ...blades,
        ...[[-0.12, -0.08, 0.95], [-0.02, -0.16, 1.0], [-0.16, -0.18, 0.88]].flatMap(([x, z, h]) => [
          stem(0.012, h, x, 0, z, REED_DARK, 4), coloured(new THREE.CapsuleGeometry(0.035, 0.12, 2, 6).translate(x, h - 0.05, z), CATTAIL)]),
        ball(0.07, 0.22, 0.1, 0.3, FROG, 1.2, 0.8, 1), ball(0.03, 0.18, 0.15, 0.35, FROG), ball(0.03, 0.26, 0.15, 0.35, FROG),
        gem(0.012, 0.18, 0.16, 0.37, P.ink), gem(0.012, 0.26, 0.16, 0.37, P.ink)]) };
    }
    case 'cactus': {
      // a cactus of the desert in a pot of clay on a little patch of sand: a round trunk, two arms bent upward, a pink
      // flower on top
      const arm = (s: number, y: number, up: number) => [
        coloured(new THREE.CapsuleGeometry(0.07, 0.14, 2, 6).rotateZ(Math.PI / 2).translate(s * 0.16, y, 0), CACTUS),
        coloured(new THREE.CapsuleGeometry(0.07, up, 2, 6).translate(s * 0.25, y + up / 2 + 0.02, 0), CACTUS)];
      return { body: merge([
        coloured(new THREE.CylinderGeometry(0.36, 0.4, 0.04, 10).translate(0, 0.02, 0), SAND),
        coloured(new THREE.CylinderGeometry(0.2, 0.15, 0.22, 10).translate(0, 0.15, 0), POT),
        coloured(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 10).translate(0, 0.27, 0), '#c46e3e'),
        coloured(new THREE.CapsuleGeometry(0.11, 0.62, 2, 8).translate(0, 0.62, 0), CACTUS),
        ...[0, 1, 2, 3].map((i) => coloured(new THREE.BoxGeometry(0.012, 0.6, 0.012).translate(Math.cos(i * 1.57) * 0.11, 0.62, Math.sin(i * 1.57) * 0.11), CACTUS_DARK)),
        ...arm(-1, 0.6, 0.18), ...arm(1, 0.75, 0.14),
        ...[0, 1, 2, 3, 4].map((i) => ball(0.035, Math.cos(i * 1.256) * 0.04, 1.08, Math.sin(i * 1.256) * 0.04, BLOOM, 1, 0.6, 1)),
        gem(0.025, 0, 1.1, 0, P.gold)]) };
    }
    case 'floe': {
      // a floe of the polar land: a slab of ice with a cap of snow, a hummock of ice at its back, a penguin chick on it
      return { body: merge([
        coloured(new THREE.CylinderGeometry(0.44, 0.46, 0.16, 7).translate(0, 0.08, 0), ICE_DEEP),
        coloured(new THREE.CylinderGeometry(0.4, 0.43, 0.06, 7).translate(0, 0.19, 0), SNOW),
        coloured(new THREE.OctahedronGeometry(0.2, 0).scale(0.9, 1.4, 0.7).translate(-0.2, 0.38, -0.18), ICE),
        coloured(new THREE.OctahedronGeometry(0.12, 0).scale(1, 1.3, 0.8).translate(0.02, 0.32, -0.26), ICE_DEEP),
        ball(0.11, 0.12, 0.34, 0.1, PENGUIN, 1, 1.25, 0.95), ball(0.075, 0.12, 0.32, 0.18, BELLY, 1, 1.25, 0.6),
        ball(0.075, 0.12, 0.5, 0.1, PENGUIN), ball(0.045, 0.12, 0.49, 0.15, BELLY, 1, 0.9, 0.6),
        coloured(new THREE.ConeGeometry(0.02, 0.06, 4).rotateX(Math.PI / 2).translate(0.12, 0.49, 0.2), BEAK),
        gem(0.012, 0.09, 0.52, 0.16, P.ink), gem(0.012, 0.15, 0.52, 0.16, P.ink),
        ...[-1, 1].map((s) => ball(0.03, 0.12 + s * 0.1, 0.34, 0.1, PENGUIN, 0.5, 1.6, 0.8)),
        ...[-1, 1].map((s) => ball(0.025, 0.12 + s * 0.04, 0.22, 0.16, BEAK, 1, 0.4, 1.4))]) };
    }
  }
}
