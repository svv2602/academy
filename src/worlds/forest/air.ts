/**
 * What floats in the forest's air (the liveliness of worlds 2-5, 2026-12-06): motes of light in the evening sun - the
 * first world's (src/game/meadow/meadow.ts `motes`), warm gold with a share of pale green - and leaves falling round her,
 * turning as they fall, ochre, orange and red as the forest's crowns. Both wrap round her in the shader (no work of the
 * processor, no triangles: points), one draw call each, no shadow.
 */
import * as THREE from 'three';
import { uTime } from '../../core/materials';
import { mulberry32 } from '../../core/util';
import { motes, type MotesLook } from '../../game/meadow/meadow';
import type { Season } from '../../game/season';

/** The motes of the forest: how many, and their look. */
export const MOTES_N = 160;
export const FOREST_MOTES: MotesLook = { color: '#ffd98a', size: [0.09, 0.08], height: [0.4, 5], seed: 17, second: { color: '#d8f0a8', share: 0.3 } };
/** The falling leaves: how many round her; m the box they fall in (wrapped round her), from how high. */
export const LEAVES_N = 70, LEAF_BOX = 36, LEAF_TOP = 9;
const LEAF_COLOURS = ['#e0a040', '#e08a3c', '#c8553d', '#d9b65a'];
/** The spring's (WORLD-31): petals of the blossom of the crowns, pink and white, in place of the leaves (the same pool). */
export const PETAL_COLOURS = ['#f6c6d6', '#f2dbe4', '#e9a8c0', '#efe6ea'];

/** The falling leaves: points that fall and sway, wrapped round `uCenter` in the shader. */
/** The summer's own (`summerThings`, src/game/season.ts): the fluff of dandelions and poplars, white and cream, in place of the leaves. */
export const FLUFF_COLOURS = ['#e8e6dc', '#e2ddcc', '#ecebe4', '#ddd8c6'];
/** m from the camera a fluff fades in over: farther than a leaf's (round and pale, near the lens it was a blot - the forest's pass 2026-12-13). */
export const FLUFF_NEAR = [3, 6] as const;
/** m: a leaf's size, a spring's petal's (smaller: a petal of the blossom, the lead's word of 2026-12-12), a summer's fluff's. */
export const LEAF_SIZE = 0.16, PETAL_SIZE = 0.07, FLUFF_SIZE = 0.02;
/** m from the camera within which a falling one fades out (none drawn as a plate across the lens). */
export const LEAF_NEAR = [1.2, 2.5] as const;

export function fallingLeaves(scene: THREE.Scene, n = LEAVES_N, seed = 29, colours: readonly string[] = LEAF_COLOURS, size = LEAF_SIZE, fluff = false) {
  const rnd = mulberry32(seed);
  const pos = new Float32Array(n * 3), aSeed = new Float32Array(n), col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    pos.set([rnd() * LEAF_BOX, rnd() * LEAF_TOP, rnd() * LEAF_BOX], i * 3);
    aSeed[i] = rnd() * 100;
    c.set(colours[i % colours.length]);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const uCenter = { value: new THREE.Vector3() }, uScale = { value: 1 };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime, uCenter, uScale, uBox: { value: LEAF_BOX }, uTop: { value: LEAF_TOP }, uSize: { value: size } },
    vertexShader: `
      uniform float uTime; uniform vec3 uCenter; uniform float uScale; uniform float uBox; uniform float uTop; uniform float uSize;
      attribute float aSeed; attribute vec3 aColor; varying vec3 vColor; varying float vA; varying float vTurn;
      void main(){
        vec3 p = position;
        // falls about 0.5 m a second, sways side to side as a leaf does, from the top again when down
        ${fluff
    // a fluff sinks slowly and drifts far on the air, rising now and then
    ? `p.y = mod(p.y - uTime * (0.12 + fract(aSeed) * 0.1) + sin(uTime * 0.5 + aSeed) * 0.4, uTop);
        p.x += sin(uTime * 0.35 + aSeed) * 2.0; p.z += cos(uTime * 0.3 + aSeed * 1.7) * 2.0;`
    : `p.y = mod(p.y - uTime * (0.4 + fract(aSeed) * 0.3), uTop);
        p.x += sin(uTime * 1.3 + aSeed) * 0.6; p.z += cos(uTime * 1.1 + aSeed * 1.7) * 0.6;`}
        p.xz = uCenter.xz + mod(p.xz - uCenter.xz + uBox * 0.5, uBox) - uBox * 0.5;
        p.y += uCenter.y;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        // gone near the box's edges, near the ground and at the top (no leaf pops in or out)
        float r = length(p.xz - uCenter.xz);
        vA = smoothstep(uBox * 0.5, uBox * 0.3, r) * smoothstep(0.0, 0.6, p.y - uCenter.y) * smoothstep(uTop, uTop - 1.5, p.y - uCenter.y)
          * smoothstep(${(fluff ? FLUFF_NEAR : LEAF_NEAR)[0].toFixed(2)}, ${(fluff ? FLUFF_NEAR : LEAF_NEAR)[1].toFixed(2)}, -mv.z);
        vColor = aColor;
        vTurn = uTime * (1.5 + fract(aSeed * 3.1) * 2.0) + aSeed;
        gl_PointSize = uScale * uSize / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vA; varying float vTurn;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        ${fluff
    // a fluff: a soft round tuft, brightest at its seed
    ? `float f = length(q) * 2.0;
        if (f > 1.0) discard;
        gl_FragColor = vec4(vColor, vA * (1.0 - f) * (1.0 - f) * 0.6);
        return;`
    : ''}
        // a leaf: a pointed oval, turning as it falls (its width with the cosine of its turn)
        float s = sin(vTurn), c = cos(vTurn);
        q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
        q.x /= max(0.25, abs(cos(vTurn * 0.7)));
        float d = abs(q.x) * 2.2 + abs(q.y) * 2.0 + q.y * q.y * 2.0;
        if (d > 1.0) discard;
        gl_FragColor = vec4(vColor * (0.85 + 0.15 * (1.0 - d)), vA);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'forest-leaves'; pts.frustumCulled = false;
  scene.add(pts);
  return { pts, uCenter, uScale };
}

/**
 * The forest's winter (WORLD-31 step 4, docs/worlds/seasons.md): snowflakes falling slowly round her in place of the
 * motes, and no leaves falling - one draw call fewer.
 */
export const FOREST_SNOWFALL: MotesLook = { color: [1, 1, 1], size: [0.07, 0.07], height: [0, 9], night: 0, fall: 0.7, seed: 17 };

/**
 * The motes and the leaves in the scene (in the winter the snowflakes alone, in the spring petals in place of the leaves,
 * in a summer of its own - `ownSummer`, the real summer: src/game/season.ts `summerThings` - fluff);
 * `update` every frame: where she is, the screen's scale of a point.
 */
export function buildAir(scene: THREE.Scene, season: Season = 'summer', ownSummer = false) {
  const winter = season === 'winter';
  const m = motes(scene, MOTES_N, 0, winter ? FOREST_SNOWFALL : FOREST_MOTES);
  const l = winter ? null : season === 'spring' ? fallingLeaves(scene, LEAVES_N, 29, PETAL_COLOURS, PETAL_SIZE)
    : ownSummer ? fallingLeaves(scene, LEAVES_N, 29, FLUFF_COLOURS, FLUFF_SIZE, true) : fallingLeaves(scene);
  return {
    leaves: l?.pts ?? null,
    update(at: THREE.Vector3, renderer: { domElement: { height: number } }, camera: THREE.PerspectiveCamera) {
      const scale = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      m.uCenter.value.copy(at); m.uScale.value = scale;
      if (l) { l.uCenter.value.copy(at); l.uScale.value = scale; }
    },
  };
}
