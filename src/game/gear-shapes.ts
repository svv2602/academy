import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE, facets, mat } from '../core/style';
import { findShape } from './collect-items';
import type { CollectKind } from './collections';

/**
 * The things built by code, not loaded (docs/worlds/style.md: our own shape on the frame, its weight only code): the
 * gifts of the characters for a trade (PLAY-28) - the crown of feathers, the acorn cap, the fly-agaric hat and the shell tiara
 * of the heroine, the leaf bow of the fawn, the leaf scarf of the owlet, the coral necklace of Bulchik. The core's models are at their budget (TECH-09, 10 MB); a thing of a few shapes costs no file.
 *
 * Each is built where a loaded one would be: in the rest-pose space of its wearer's unscaled model, as tools/items/
 * items.py and pet_items.py model theirs - in Blender's axes (z up, the face to -y), turned here into the model's own
 * (y up: Blender's (x, y, z) is (x, z, -y)). src/game/gear.ts and petgear.ts hang it under its bone as they hang a
 * loaded one. The parts of one material are merged: a thing is one draw a material.
 */

type Part = { geo: THREE.BufferGeometry; mat: THREE.Material };
const BLENDER_TO_MODEL = new THREE.Matrix4().makeRotationX(-Math.PI / 2);

/** An ellipsoid of semi-axes `r` at `at` (Blender's axes), turned by `rot` (Euler XYZ, radians). */
function egg(n: number, at: readonly number[], r: readonly number[], rot: readonly number[] = [0, 0, 0]) {
  return new THREE.SphereGeometry(1, n, Math.max(3, Math.round(n / 2))).scale(r[0], r[1], r[2])
    .applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])))
    .translate(at[0], at[1], at[2]);
}

/** The parts merged by material, turned into the model's axes: one mesh a material, each casting a shadow. */
function assemble(name: string, parts: Part[]): THREE.Group {
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const p of parts) (byMat.get(p.mat) ?? byMat.set(p.mat, []).get(p.mat)!).push(p.geo.toNonIndexed());
  const g = new THREE.Group();
  g.name = name;
  for (const [m, geos] of byMat) {
    const geo = mergeGeometries(geos)!.applyMatrix4(BLENDER_TO_MODEL);
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    g.add(mesh);
  }
  return g;
}

/** The crown of feathers: a golden band round her head and seven feathers up round its back and sides, never over the face. */
function featherCrown(): THREE.Group {
  const parts: Part[] = [{ geo: new THREE.TorusGeometry(0.2, 0.018, 6, 20).rotateX(THREE.MathUtils.degToRad(-8)).translate(0, 0.03, 1.12), mat: mat.glow('gold', 0.25) }];
  const feather = mat.cloth('white'), tips = [mat.glow('lilac', 0.2), mat.glow('gold', 0.2)];
  [-150, -120, -90, -60, -30, 0, 30].forEach((deg, i) => {
    const a = THREE.MathUtils.degToRad(deg + 90), ox = Math.sin(a), oy = Math.cos(a);     // 0 at the back (+y), round to the sides
    const x = 0.2 * ox, y = 0.03 + 0.2 * oy, h = i === 3 ? 0.17 : 0.13;
    const lean = [THREE.MathUtils.degToRad(-14) * oy, THREE.MathUtils.degToRad(14) * ox, 0];
    parts.push({ geo: egg(6, [x + ox * 0.02, y + oy * 0.02, 1.13 + h / 2], [0.0385, 0.012, h / 2], lean), mat: feather });
    parts.push({ geo: egg(4, [x + ox * 0.035, y + oy * 0.035, 1.13 + h * 0.95], [0.022, 0.013, 0.029]), mat: tips[i % 2] });
  });
  return assemble('feather_crown', parts);
}

/**
 * The acorn cap: the cup of an acorn on the crown of her head, knobbly, a short stalk on top. The customer on the frames
 * (2026-11-21): "a little smaller" - K of its first size (0.3 x 0.28 x 0.16 m), set a little higher so it sits on the crown.
 */
const CAP_K = 0.78;
/**
 * Its colours: a warm light hazel, the knobs lighter, the stalk darker - the customer (2026-11-21): "lighter", it was lost
 * on her chestnut hair (the cup was '#8c6142', the knobs '#9e7350').
 */
const CAP = { cup: '#c99a5b', knob: '#e0bb80', stalk: '#5e3d22' } as const;
function acornCap(): THREE.Group {
  const k = CAP_K, Z = 1.1, R = [0.3 * k, 0.28 * k, 0.16 * k];
  const parts: Part[] = [{ geo: egg(facets(0.6), [0, 0.02, Z], R), mat: mat.wood(CAP.cup) }];
  const knob = mat.wood(CAP.knob);
  for (const [ring, [zr, n]] of ([[0.4, 9], [0.75, 6]] as const).entries()) {
    for (let i = 0; i < n; i++) {
      const a = THREE.MathUtils.degToRad(i * 360 / n + ring * 13), el = Math.acos(zr);
      parts.push({ geo: egg(4, [R[0] * Math.sin(el) * Math.cos(a), 0.02 + R[1] * Math.sin(el) * Math.sin(a), Z + R[2] * zr], [0.025 * k, 0.025 * k, 0.015 * k]), mat: knob });
    }
  }
  parts.push({ geo: new THREE.CylinderGeometry(0.018 * k, 0.018 * k, 0.08 * k, 6).rotateX(Math.PI / 2).rotateY(THREE.MathUtils.degToRad(12)).translate(0.01, 0.02, Z + R[2] + 0.03 * k), mat: mat.wood(CAP.stalk) });
  return assemble('acorn_cap', parts);
}

/** The fawn's leaf bow: by its left ear, two autumn leaves for loops and an acorn-brown knot (the units of the fawn's model, 1.5 times big as its other things). */
function fawnLeafBow(): THREE.Group {
  const at = [0.28, -1.86, 4.0], k = 1.5;
  return assemble('fawn_leaf_bow', [
    { geo: egg(8, [at[0] - 0.1 * k, at[1], at[2] + 0.02 * k], [0.125 * k, 0.035 * k, 0.06 * k]), mat: mat.cloth('#ff8c26') },
    { geo: egg(8, [at[0] + 0.1 * k, at[1], at[2] + 0.02 * k], [0.125 * k, 0.035 * k, 0.06 * k]), mat: mat.cloth('#e64026') },
    { geo: egg(6, at, [0.05 * k, 0.04 * k, 0.05 * k]), mat: mat.wood('#8c6142') },
  ]);
}

/**
 * The fly-agaric hat, Borovik's gift (the forest's trade, the customer's word of 2026-11-22): a red cap with white dots, as
 * the caps of the gnomes' houses, sitting on the crown of her head over a pale ring of its gills - a little wider than the
 * acorn cap, as low.
 */
export const AGARIC = { cap: '#d8443a', dot: '#fff4e2', gills: '#f3e2c4' } as const;
function mushroomHat(): THREE.Group {
  const Z = 1.1, R = [0.27, 0.26, 0.17];
  const parts: Part[] = [
    { geo: egg(facets(0.6), [0, 0.02, Z + 0.02], R), mat: mat.cloth(AGARIC.cap) },
    { geo: new THREE.CylinderGeometry(R[0] * 0.96, R[0] * 0.8, 0.035, 14).rotateX(Math.PI / 2).translate(0, 0.02, Z), mat: mat.cloth(AGARIC.gills) },
  ];
  const dot = mat.cloth(AGARIC.dot);
  // seven dots on its top and sides, flat on the cap (each turned to the cap's normal there); none over the face (-y)
  const up = new THREE.Vector3(0, 0, 1);
  for (const [el, az] of [[0, 0], [0.8, 90], [0.8, 150], [0.8, 30], [0.75, 210], [0.75, 330], [0.45, 250]] as const) {
    const a = THREE.MathUtils.degToRad(az), s = Math.sin(el), c = Math.cos(el);
    const at = new THREE.Vector3(R[0] * s * Math.cos(a), 0.02 + R[1] * s * Math.sin(a), Z + 0.02 + R[2] * c);
    const n = new THREE.Vector3(s * Math.cos(a) / R[0], s * Math.sin(a) / R[1], c / R[2]).normalize();
    const geo = new THREE.SphereGeometry(1, 6, 3).scale(0.042, 0.042, 0.014).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n));
    parts.push({ geo: geo.translate(at.x, at.y, at.z), mat: dot });
  }
  return assemble('mushroom_hat', parts);
}

/**
 * The owlet's leaf scarf, Mudrena's gift: a ring of autumn orange round its neck (the owlet's model is about 1.9 units
 * high, its Head bone 0.18 over the middle) with three leaves on it and a short end hanging in front.
 */
function owletLeafScarf(): THREE.Group {
  // its middle a little to the front (-y): the owlet's chest bulges forward, its back is flat
  const Z = -0.06, r = 0.42, F = -0.22;
  const leaf = [mat.cloth('#e8892e'), mat.cloth('#d9502a'), mat.cloth('#f2b233')];
  const parts: Part[] = [
    { geo: new THREE.TorusGeometry(r, 0.085, 6, 18).scale(1, 1, 1.3).translate(0, F, Z), mat: leaf[0] },
    // its end hanging in front, a little aside
    { geo: egg(6, [0.12, F - r - 0.05, Z - 0.17], [0.075, 0.045, 0.16], [0.2, 0, 0]), mat: leaf[0] },
  ];
  // three leaves on its front, flat against it, pointing out and down
  [-35, 0, 35].forEach((deg, i) => {
    const a = THREE.MathUtils.degToRad(deg - 90);
    parts.push({ geo: egg(5, [Math.cos(a) * (r + 0.07), F + Math.sin(a) * (r + 0.07), Z + 0.02], [0.1, 0.03, 0.07], [0, 0, a + Math.PI / 2]), mat: leaf[(i + 1) % 3] });
  });
  return assemble('owlet_leaf_scarf', parts);
}

/** The things built here, by id: what loadGear / loadPetGear hang instead of a loaded model. */
/**
 * The shell tiara, Khvylia's gift (the sea's trade, the customer's word of 2026-11-23): a pearl band round her head and
 * three spiral shells on it - the sea's finds made small (src/game/collect-items.ts), pink and pearl whorls narrowing to
 * a point - the middle one up over the brow, the other two lower at its sides; none hangs over the face.
 */
export const SHELL_TIARA = { band: '#fde0ec', shell: '#ff9fc4', pearl: '#fff2f6' } as const;
function shellTiara(): THREE.Group {
  const Z = 1.12, R = 0.2;
  const band = mat.glow(SHELL_TIARA.band, 0.2), pink = mat.glow(SHELL_TIARA.shell, 0.15), pearl = mat.cloth(SHELL_TIARA.pearl);
  const parts: Part[] = [{ geo: new THREE.TorusGeometry(R, 0.02, 5, 20).rotateX(THREE.MathUtils.degToRad(8)).translate(0, 0.0, Z), mat: band }];
  // a shell standing on the band at `deg` round it (0 the front, -y, the face's side), `k` its size, `up` how high on the band
  const shell = (deg: number, k: number, up: number) => {
    const a = THREE.MathUtils.degToRad(deg), x = R * Math.sin(a), y = -R * Math.cos(a), z = Z + up;
    [0, 1, 2].forEach((w) => parts.push({
      geo: new THREE.TorusGeometry((0.034 - w * 0.01) * k, (0.015 - w * 0.0036) * k, 4, 8).translate(x, y, z + w * 0.022 * k), mat: w % 2 ? pearl : pink,
    }));
    parts.push({ geo: new THREE.ConeGeometry(0.011 * k, 0.034 * k, 6).rotateX(Math.PI / 2).translate(x, y, z + 0.07 * k), mat: pink });
  };
  shell(0, 1.25, 0.05);
  shell(-35, 0.9, 0.025);
  shell(35, 0.9, 0.025);
  return assemble('shell_tiara', parts);
}

/**
 * Bulchik's coral necklace, Bulk's gift (the sea's trade): a pearl string round his neck with coral beads on it and a
 * twig of coral hanging in front - the sea's coral find made small (src/game/collections.ts). Bulk's model (Bulchik's
 * too, smaller, src/game/pets.ts): y 0-1.42 (Blender's z), his neck the narrowest at z 0.5-0.56, x ±0.23, y ±0.33 (Blender's),
 * the big head from z 0.7 up, his chest out to y -0.33 below; the string a little lower in front, as a necklace hangs, the
 * twig short, off the chest.
 */
export const CORAL_NECKLACE = { string: '#fff2f6', coral: '#ff6f61', pearl: '#ffe4ec' } as const;
function bulchikCoralNecklace(): THREE.Group {
  const Z = 0.53, Y = 0, RX = 0.27, RY = 0.37, TILT = THREE.MathUtils.degToRad(12);
  const str = mat.cloth(CORAL_NECKLACE.string), coral = mat.glow(CORAL_NECKLACE.coral, 0.15), pearl = mat.cloth(CORAL_NECKLACE.pearl);
  // a point on the string at `deg` round it (0 the front, -y, the face's side), the string tilted down in front
  const on = (deg: number, out = 0) => {
    const a = THREE.MathUtils.degToRad(deg);
    const v = new THREE.Vector3((RX + out) * Math.sin(a), -(RY + out) * Math.cos(a), 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT);
    return [v.x, v.y + Y, v.z + Z];
  };
  const parts: Part[] = [{
    geo: new THREE.TorusGeometry(1, 0.025, 4, 18).scale(RX, RY, 1).rotateX(TILT).translate(0, Y, Z), mat: str,
  }];
  // beads round it, coral and pearl in turn, the big ones to the front; none at the back (+y), under the crest
  [-120, -95, -70, -45, -22, 22, 45, 70, 95, 120].forEach((deg, i) => {
    const r = Math.abs(deg) < 50 ? 0.05 : 0.04;
    parts.push({ geo: egg(6, on(deg, 0.01), [r, r, r]), mat: i % 2 ? pearl : coral });
  });
  // the twig in front: a stem down from the string and two branches, each with a rounded tip
  const [fx, fy, fz] = on(0, 0.04);
  parts.push({ geo: egg(6, [fx, fy, fz], [0.045, 0.045, 0.045]), mat: pearl });
  parts.push({ geo: new THREE.CylinderGeometry(0.018, 0.024, 0.08, 5).rotateX(Math.PI / 2).translate(fx, fy - 0.01, fz - 0.06), mat: coral });
  for (const side of [-1, 1]) {
    const tip = [fx + side * 0.05, fy - 0.015, fz - 0.08];
    parts.push({ geo: new THREE.CylinderGeometry(0.012, 0.016, 0.07, 5).rotateX(Math.PI / 2).rotateY(side * 0.7).translate(fx + side * 0.025, fy - 0.012, fz - 0.07), mat: coral });
    parts.push({ geo: egg(5, tip, [0.02, 0.02, 0.02]), mat: coral });
  }
  parts.push({ geo: egg(5, [fx, fy - 0.01, fz - 0.11], [0.024, 0.024, 0.024]), mat: coral });
  return assemble('bulchik_coral_necklace', parts);
}

/*
 * The gifts of the residents for a fruit of the garden by the Tree (part C3 of the cauldron, src/game/garden.ts; the
 * customer's word of 2026-11-29 «вещи годятся, делаем»): one a world, given once for a fruit of its world.
 */
export const GARDEN_GIFT = { petal: '#ff9ed2', heart: '#ffd24d', berry: '#8a6bff', stick: '#fff4e2', sugar: '#ffd24d', speck: '#ffffff', cloud: '#f4f8ff', peach: '#ffb38a', beret: '#ff4f5e', leaf: '#5fbf4a' } as const;

/**
 * The fairy-flower clip, the fairy world's resident's gift: a pink five-petal flower with a yellow heart, in her hair at
 * the side of her brow (+x, her left), turned half to the front (-y) so that it is seen as she faces the camera.
 */
function fairyFlowerClip(): THREE.Group {
  const at = new THREE.Vector3(0.24, -0.17, 1.08), petal = mat.glow(GARDEN_GIFT.petal, 0.15);
  // the flower's plane: across its normal, which points out to the front and her left
  const n = new THREE.Vector3(0.6, -0.8, 0.15).normalize(), u = new THREE.Vector3(0, 0, 1).cross(n).normalize(), v = n.clone().cross(u);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  const flat = (c: THREE.Vector3, r: number) => new THREE.SphereGeometry(1, 6, 3).scale(r, r, r * 0.35).applyQuaternion(turn).translate(c.x, c.y, c.z);
  const parts: Part[] = [{ geo: flat(at.clone().addScaledVector(n, 0.012), 0.022), mat: mat.glow(GARDEN_GIFT.heart, 0.2) }];
  for (let i = 0; i < 5; i++) {
    const a = THREE.MathUtils.degToRad(i * 72 + 90);
    parts.push({ geo: flat(at.clone().addScaledVector(u, Math.cos(a) * 0.042).addScaledVector(v, Math.sin(a) * 0.042), 0.032), mat: petal });
  }
  return assemble('fairy_flower_clip', parts);
}

/** The id of the key clip and the name of its one mesh (its glow is changed by the world where it shines). */
export const KEY_CLIP = 'key_clip';
export const KEY_CLIP_MESH = 'key_clip_gold';
/** The glow of the key clip as it is: the world where it shines raises it (src/worlds/fairy/niche.ts). */
export const KEY_CLIP_GLOW = 0.25;

/**
 * The key clip (PLAY-56, the customer's «Заколка-ключик (Recommended)» of 2026-12-04): a little golden key in her hair
 * where the flower clip sits - a ring with the round sign of the niche's door in it, a short stem and two teeth, laid
 * flat in the hair, the ring up and to the front. One mesh of a glow material of its own: it shines brighter by the niche.
 */
function keyClip(): THREE.Group {
  const at = new THREE.Vector3(0.24, -0.17, 1.1);
  const n = new THREE.Vector3(0.6, -0.8, 0.15).normalize(), u = new THREE.Vector3(0, 0, 1).cross(n).normalize(), v = n.clone().cross(u);
  const flat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  // the stem runs down and back from the ring, along `w` in the plane of the hair
  const w = v.clone().multiplyScalar(-1).addScaledVector(u, -0.45).normalize(), side = n.clone().cross(w).normalize();
  const along = (from: THREE.Vector3, len: number, r: number) => new THREE.CylinderGeometry(r, r, len, 6)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), w))
    .translate(from.x + w.x * len / 2, from.y + w.y * len / 2, from.z + w.z * len / 2);
  const ringR = 0.032, stem = at.clone().addScaledVector(w, ringR), end = stem.clone().addScaledVector(w, 0.075);
  const tooth = (k: number) => new THREE.BoxGeometry(0.022, 0.009, 0.007)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), side))
    .translate(...end.clone().addScaledVector(w, -k).addScaledVector(side, 0.012).toArray() as [number, number, number]);
  const gold = mat.own('glow', 'gold', KEY_CLIP_GLOW);
  gold.name = 'style:glow-own|key_clip';
  const parts: Part[] = [
    { geo: new THREE.TorusGeometry(ringR, 0.007, 5, 14).applyQuaternion(flat).translate(at.x, at.y, at.z), mat: gold },
    // the round sign inside the ring: a flat disc, as on the door of the niche
    { geo: new THREE.CylinderGeometry(0.017, 0.017, 0.006, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)).translate(at.x, at.y, at.z), mat: gold },
    { geo: along(stem, 0.075, 0.006), mat: gold },
    { geo: tooth(0.004), mat: gold },
    { geo: tooth(0.024), mat: gold },
  ];
  const g = assemble(KEY_CLIP, parts);
  g.children[0].name = KEY_CLIP_MESH;
  return g;
}

/** The sugar-flower wreath, Imbir's gift: a cream band round her head with ten yellow sugar flowers, a white speck on each (as the shop's wreath sits). */
function sugarWreath(): THREE.Group {
  const R = 0.235, flower = mat.glow(GARDEN_GIFT.sugar, 0.15), speck = mat.cloth(GARDEN_GIFT.speck);
  const parts: Part[] = [{ geo: new THREE.TorusGeometry(R, 0.016, 5, 22).rotateX(THREE.MathUtils.degToRad(-12)).translate(0, 0.02, 1.07), mat: mat.cloth(GARDEN_GIFT.stick) }];
  for (let i = 0; i < 10; i++) {
    const a = THREE.MathUtils.degToRad(i * 36), x = R * Math.cos(a), y = 0.02 + R * Math.sin(a), z = 1.07 - 0.05 * Math.sin(a);
    parts.push({ geo: egg(6, [x, y, z], [0.032, 0.032, 0.026]), mat: flower });
    parts.push({ geo: egg(4, [x, y, z + 0.024], [0.011, 0.011, 0.008]), mat: speck });
  }
  return assemble('sugar_wreath', parts);
}

/** The wand's grip and tip in her right hand (as tools/items/items.py has the shop's wands: 60 degrees up, a touch in). */
const WAND_GRIP = new THREE.Vector3(-0.41, 0.02, 0.63);
const WAND_DIR = new THREE.Vector3(Math.cos(Math.PI / 3) * Math.sin(THREE.MathUtils.degToRad(80)), Math.cos(Math.PI / 3) * Math.cos(THREE.MathUtils.degToRad(80)), Math.sin(Math.PI / 3));
const WAND_TIP = WAND_GRIP.clone().addScaledVector(WAND_DIR, 0.34);
function wandStick(colour: `#${string}`): Part {
  const mid = WAND_GRIP.clone().add(WAND_TIP).multiplyScalar(0.5);
  const geo = new THREE.CylinderGeometry(0.008, 0.008, 0.34, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), WAND_DIR)).translate(mid.x, mid.y, mid.z);
  return { geo, mat: mat.cloth(colour) };
}
const overTip = (d: number, side = new THREE.Vector3()) => WAND_TIP.clone().addScaledVector(WAND_DIR, d).add(side).toArray();

/** The sea-berry wand, Iskorka's gift: a pale wand, a bunch of five violet sea berries at its tip, glowing a little. */
function wandSeaberry(): THREE.Group {
  const berry = mat.glow(GARDEN_GIFT.berry, 0.35), parts: Part[] = [wandStick(GARDEN_GIFT.stick)];
  parts.push({ geo: egg(6, overTip(0.05), [0.03, 0.03, 0.03]), mat: berry });
  for (let i = 0; i < 4; i++) {
    const a = THREE.MathUtils.degToRad(i * 90 + 45);
    parts.push({ geo: egg(6, overTip(0.025, new THREE.Vector3(Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0)), [0.026, 0.026, 0.026]), mat: berry });
  }
  return assemble('wand_seaberry', parts);
}

/** The id of the wand of the fireflies and the name of its glowing mesh (the world where it shines changes its glow). */
export const WAND_FIREFLY = 'wand_firefly';
export const WAND_FIREFLY_LIGHT = 'wand_firefly_light';
/** The glow of the wand's firefly as it is: the fairies' world raises it near a hidden sign (src/worlds/fairy/firefly.ts). */
export const WAND_FIREFLY_GLOW = 0.5;

/**
 * The wand of the fireflies (PLAY-57, the customer's «Только в мире (Recommended)» of 2026-12-04): given by the fireflies
 * at the tree of the drawing. A dark twig, a round warm-yellow firefly at its tip and three little ones round it - the
 * light one mesh of a glow material of its own, so that it can shine brighter where a sign is hidden.
 */
function wandFirefly(): THREE.Group {
  const light = mat.own('glow', '#ffe680', WAND_FIREFLY_GLOW);
  light.name = 'style:glow-own|wand_firefly';
  const parts: Part[] = [wandStick('#6b4a2e'), { geo: egg(7, overTip(0.035), [0.034, 0.034, 0.034]), mat: light }];
  for (let i = 0; i < 3; i++) {
    const a = THREE.MathUtils.degToRad(i * 120 + 30);
    parts.push({ geo: egg(5, overTip(0.02 + i * 0.022, new THREE.Vector3(Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0)), [0.012, 0.012, 0.012]), mat: light });
  }
  const g = assemble(WAND_FIREFLY, parts);
  for (const m of g.children as THREE.Mesh[]) if (m.material === light) m.name = WAND_FIREFLY_LIGHT;
  return g;
}

/** The cloud wand with a peach, Chirika's gift: a white wand, a little white cloud at its tip and a peach on it. */
function wandCloudpeach(): THREE.Group {
  const cloud = mat.glow(GARDEN_GIFT.cloud, 0.2), parts: Part[] = [wandStick(GARDEN_GIFT.stick)];
  for (const [dx, dy, d, r] of [[0, 0, 0.05, 0.045], [0.04, 0.01, 0.035, 0.035], [-0.04, -0.01, 0.035, 0.035]] as const) {
    parts.push({ geo: egg(7, overTip(d, new THREE.Vector3(dx, dy, 0)), [r, r * 0.9, r * 0.8]), mat: cloud });
  }
  parts.push({ geo: egg(7, overTip(0.075, new THREE.Vector3(0, -0.02, 0)), [0.03, 0.03, 0.032]), mat: mat.glow(GARDEN_GIFT.peach, 0.15) });
  return assemble('wand_cloudpeach', parts);
}

/**
 * The owlet's strawberry beret, Shustrik's gift: a little red beret with a green stalk, on the top of the owlet's head
 * (its Head bone 0.18 over the model's middle, the top of the head 0.95: 0.77 over the bone; the face to -y).
 */
function owletBerryBeret(): THREE.Group {
  const Z = 0.74;
  return assemble('owlet_berry_beret', [
    { geo: egg(10, [0.03, 0.04, Z], [0.32, 0.3, 0.1], [0, 0.18, 0]), mat: mat.cloth(GARDEN_GIFT.beret) },
    { geo: new THREE.CylinderGeometry(0.022, 0.03, 0.1, 6).rotateX(Math.PI / 2).translate(0.05, 0.04, Z + 0.12), mat: mat.cloth(GARDEN_GIFT.leaf) },
    { geo: egg(5, [0.1, 0.04, Z + 0.15], [0.07, 0.025, 0.035], [0, -0.4, 0]), mat: mat.cloth(GARDEN_GIFT.leaf) },
  ]);
}

/**
 * The satchel on her side (PLAY-61, the explorer's backpack of the deferred episodes; the customer's word of 2026-12-04
 * «На боку (Recommended)»): a leather pouch on a thin belt round her waist, behind her left hip - out of the way of her
 * left hand, seen from the camera behind her -, its flap with a button and her favourite find on it (src/game/satchel.ts).
 * One mesh coloured by vertex, the find's own colours with it (its shape as in the world, src/game/collect-items.ts):
 * one draw wherever she is (the lead, 2026-12-04: «одной сеткой, +1 вызов»), no shadow of its own - the reason for its
 * own material instead of the shared ones (src/core/style.ts `mat`: a part a material, a draw each).
 *
 * Built straight in the rest-pose space of her unscaled model in its own axes (y up, her face to +z, her left to +x;
 * hero/child.glb, 1.2 m: spine_01 at 0.567 m, the waist ±0.09 m across, -0.044 to 0.12 m front to back), not in
 * Blender's as the hats: the find's shape stands up along y as it does in the world.
 */
export const SATCHEL_MESH = 'satchel-mesh';
/** Where the pouch hangs: its middle, and the way its face looks (out behind her left hip). */
export const SATCHEL = { x: 0.095, y: 0.52, z: -0.067, turn: Math.atan2(1, -1) } as const;
/** m: the find on the flap, its widest. */
export const SATCHEL_FIND = 0.045;
let satchelMat: THREE.MeshStandardMaterial | null = null;
/** Coloured by vertex, made once: every satchel the same material. */
export const satchelMaterial = () => (satchelMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true }));

/** A part of the satchel in `color`: unindexed, coloured by vertex, only its positions and colours (merged with the find's). */
function tinted(geo: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.getAttribute('position').count;
  if (g !== geo) geo.dispose();
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return bare(g);
}
/** Only the positions and the colours: what every part shares, so that they merge. */
function bare(g: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'color') g.deleteAttribute(name);
  return g;
}

/** The satchel's one geometry: the pouch, its flap and button, the belt, and `find` on the flap (null - an empty flap). */
export function satchelGeometry(find: CollectKind | null): THREE.BufferGeometry {
  const nx = Math.sin(SATCHEL.turn), nz = Math.cos(SATCHEL.turn);
  /** Turned to face out, `out` m out from the pouch's middle along its face, `up` m up. */
  const place = (geo: THREE.BufferGeometry, out: number, up: number) => geo.rotateY(SATCHEL.turn).translate(SATCHEL.x + nx * out, SATCHEL.y + up, SATCHEL.z + nz * out);
  const parts = [
    tinted(place(new THREE.BoxGeometry(0.075, 0.085, 0.03), 0, 0), PALETTE.wood),
    tinted(place(new THREE.BoxGeometry(0.079, 0.05, 0.008), 0.019, 0.02), PALETTE.woodDark),
    tinted(place(new THREE.SphereGeometry(0.007, facets(0.014), Math.ceil(facets(0.014) / 2)), 0.024, -0.004), PALETTE.gold),
    // the belt: an oval round her waist, just over the pouch's top
    tinted(new THREE.TorusGeometry(0.093, 0.0065, 4, facets(0.19)).rotateX(Math.PI / 2).scale(0.097 / 0.093, 1, 0.088 / 0.093).translate(0, 0.565, 0.038), PALETTE.woodDark),
  ];
  if (find) parts.push(bare(place(findShape(find, SATCHEL_FIND), 0.04, -0.008)));
  const geo = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  return geo;
}

/** The satchel as the gear hangs it (src/game/gear.ts): one mesh, named so that its find can be changed. */
function satchel(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'satchel';
  const mesh = new THREE.Mesh(satchelGeometry(null), satchelMaterial());
  mesh.name = SATCHEL_MESH;
  g.add(mesh);
  return g;
}

/**
 * The wings of the worlds (the customer's words of 2026-12-07 21:58 and 2026-12-08 08:5x: a resident of each world 2-5
 * gives its wings for the world's potion and stars, src/game/world-wings.ts): two halves named `wing_l` and `wing_r`, as
 * the butterfly's model has them (so src/game/gear.ts beats them the same way), hung where its are - 0.6 m up her back,
 * 0.16 m behind it - each about a third of a metre out to its side. Built in the model's own axes (y up, the back to -z):
 * `half` gives the parts of the left one (out to +x, flat in x-y); the right is its mirror. Each half is one mesh a material.
 */
const WING_AT = [0, 0.6, -0.16] as const;
type HalfPart = { geo: THREE.BufferGeometry; mat: THREE.Material };
function wingPair(name: string, half: () => HalfPart[]): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  for (const side of [1, -1]) {
    const w = new THREE.Group();
    w.name = side > 0 ? 'wing_l' : 'wing_r';
    w.position.set(WING_AT[0], WING_AT[1], WING_AT[2]);
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const p of half()) {
      const geo = p.geo.toNonIndexed();
      if (side < 0) { geo.scale(-1, 1, 1); const pos = geo.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < pos.count; i += 3) { const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i); pos.setXYZ(i, pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)); pos.setXYZ(i + 1, ax, ay, az); } }
      (byMat.get(p.mat) ?? byMat.set(p.mat, []).get(p.mat)!).push(geo);
    }
    for (const [m, geos] of byMat) {
      const geo = mergeGeometries(geos)!;
      geo.computeVertexNormals(); geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = true;
      w.add(mesh);
    }
    g.add(w);
  }
  return g;
}
/** A flat blade: an ellipsoid of half-length `l` and half-width `w` (thin in z), its root at the origin, out at `deg` from +x. */
function blade(l: number, w: number, deg: number, thick = 0.008, n = 10): THREE.BufferGeometry {
  const a = THREE.MathUtils.degToRad(deg);
  return new THREE.SphereGeometry(1, n, Math.max(3, Math.round(n / 2))).scale(l, w, thick).translate(l, 0, 0).rotateZ(a);
}
/** The forest's: two leaves a side, the upper long, the lower short, a darker vein along each. */
function wingsLeaf(): THREE.Group {
  return wingPair('wings_leaf', () => {
    const leaf = mat.cloth('#6fc25a'), vein = mat.cloth('#3e8a3a');
    return [
      { geo: blade(0.17, 0.085, 28), mat: leaf }, { geo: blade(0.12, 0.06, -32), mat: leaf },
      { geo: blade(0.16, 0.008, 28, 0.012, 6), mat: vein }, { geo: blade(0.11, 0.007, -32, 0.012, 6), mat: vein },
    ];
  });
}
/** The sea's: a fan of a fin, translucent turquoise, five rays across it. */
function wingsFin(): THREE.Group {
  return wingPair('wings_fin', () => {
    const fin = mat.glow('#7fe3dc', 0.25), ray = mat.cloth('#2f9fa8');
    const parts: HalfPart[] = [{ geo: blade(0.16, 0.13, 8), mat: fin }];
    for (const d of [-36, -16, 4, 24, 44]) parts.push({ geo: blade(0.15, 0.006, d * 0.85, 0.012, 6), mat: ray });
    return parts;
  });
}
/** The Sweet Land's: two drops of caramel a side, amber and glossy, a lighter glint on each. */
function wingsCaramel(): THREE.Group {
  return wingPair('wings_caramel', () => {
    const amber = mat.glow('#e8a33c', 0.2), glint = mat.glow('#ffe2a0', 0.5);
    return [
      { geo: blade(0.16, 0.1, 22, 0.02), mat: amber }, { geo: blade(0.11, 0.07, -30, 0.02), mat: amber },
      { geo: blade(0.05, 0.02, 26, 0.024, 6).translate(0.06, 0.03, 0), mat: glint },
    ];
  });
}
/** The sky's: a little cloud a side - puffs along an arc, white with a faint glow. */
function wingsCloud(): THREE.Group {
  return wingPair('wings_cloud', () => {
    const puff = mat.glow('#ffffff', 0.15);
    const at = [[0.05, 0.02, 0.06], [0.13, 0.09, 0.075], [0.22, 0.13, 0.065], [0.29, 0.1, 0.05], [0.12, -0.04, 0.055], [0.2, 0.0, 0.05]];
    return at.map(([x, y, r]) => ({ geo: new THREE.SphereGeometry(r, facets(2 * r), Math.max(3, Math.round(facets(2 * r) / 2))).scale(1, 1, 0.55).translate(x, y, 0), mat: puff }));
  });
}

export const BUILT: Readonly<Record<string, () => THREE.Group>> = {
  satchel,
  fairy_flower_clip: fairyFlowerClip, sugar_wreath: sugarWreath, wand_seaberry: wandSeaberry, wand_cloudpeach: wandCloudpeach, owlet_berry_beret: owletBerryBeret,
  feather_crown: featherCrown, acorn_cap: acornCap, mushroom_hat: mushroomHat, shell_tiara: shellTiara, fawn_leaf_bow: fawnLeafBow, owlet_leaf_scarf: owletLeafScarf,
  bulchik_coral_necklace: bulchikCoralNecklace, key_clip: keyClip, wand_firefly: wandFirefly,
  wings_leaf: wingsLeaf, wings_fin: wingsFin, wings_caramel: wingsCaramel, wings_cloud: wingsCloud,
};
