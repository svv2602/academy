/**
 * The daisies and the cornflowers of the first world's summer meadow (WORLD-31, the summer of its own; the customer
 * 2026-12-12 «можно менять лето»): in place of two kinds of the kit's flowers (./scenery.ts), as the tulips of the spring.
 * No red among them: the red flowers of Pip's command are the only red of the meadow (./red-flowers.ts).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { placeAt as m4, seasonPart as part } from '../../game/season-things';

/**
 * The colours of the summer's flowers. The daisy's white is under the bloom's threshold lit (src/core/renderer.ts 0.9: a
 * near-white blurs at q2), a cream rather than a white.
 */
export const SUMMER_FLOWERS = { daisy: '#e6e3d6', heart: '#f2c22a', cornflower: '#3f6fe0', cornflowerDark: '#2a4bb0' } as const;
const STEM = '#4f9e3c', LEAF = '#5fb04a';

/** How much larger than drawn below: a flower of the meadow reads from the camera behind her by its head. */
const GROW = 1.2;
const merged = (parts: THREE.BufferGeometry[]) => {
  const geo = mergeGeometries(parts).scale(GROW, GROW, GROW);
  for (const g of parts) g.dispose();
  return geo;
};

/** A stem `h` tall with two narrow leaves at its foot. */
function stemParts(h: number): THREE.BufferGeometry[] {
  const out = [part(new THREE.CylinderGeometry(0.007, 0.011, h, 4), STEM, m4(0, h / 2, 0))];
  for (const s of [-1, 1]) out.push(part(new THREE.SphereGeometry(0.04, 4, 3).scale(0.3, 2.2, 1), LEAF, m4(s * 0.025, 0.08, 0, s * 0.6, 1, 1, 1, s * 0.3)));
  return out;
}

/** A daisy: twelve cream petals round a yellow heart, its face turned up to the sky, 0.43 m tall. */
export function daisyGeo(): THREE.BufferGeometry {
  const h = 0.34, out = stemParts(h);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    out.push(part(new THREE.SphereGeometry(0.03, 4, 3).scale(0.42, 0.14, 1.6), SUMMER_FLOWERS.daisy, m4(Math.sin(a) * 0.045, h + 0.01, Math.cos(a) * 0.045, a, 1, 1, 1, -0.12)));
  }
  out.push(part(new THREE.SphereGeometry(0.024, 6, 4).scale(1, 0.55, 1), SUMMER_FLOWERS.heart, m4(0, h + 0.018, 0)));
  return merged(out);
}

/** A cornflower: a ring of eight flared blue florets round a darker knob, 0.48 m tall. */
export function cornflowerGeo(): THREE.BufferGeometry {
  const h = 0.38, out = stemParts(h);
  out.push(part(new THREE.SphereGeometry(0.022, 5, 4).scale(1, 1.2, 1), STEM, m4(0, h, 0)));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    // a floret: a cone, its tip at the knob, its mouth out and up a little
    const cone = new THREE.ConeGeometry(0.022, 0.05, 5, 1, true).rotateZ(Math.PI / 2 + 0.5).translate(0.03, 0.012, 0);
    out.push(part(cone, i % 2 ? SUMMER_FLOWERS.cornflower : SUMMER_FLOWERS.cornflowerDark, m4(0, h + 0.02, 0, a)));
  }
  out.push(part(new THREE.SphereGeometry(0.016, 5, 3), SUMMER_FLOWERS.cornflowerDark, m4(0, h + 0.03, 0)));
  return merged(out);
}
