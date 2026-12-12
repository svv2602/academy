import * as THREE from 'three';
import { mulberry32 } from '../../core/util';

/**
 * The light of the sea from above (the customer's «делаем все», 2026-12-07 ≈21:46, the look of the sea: «подводный свет»;
 * the look aimed at - «ок» 23:18 to a picture of an abyssal garden, lighter, in our faceted style):
 * - rays: soft slanted sheets of light round the heroine, brightest up by the surface, fading to the floor, gone near
 *   the camera (a shaft before the camera washed the picture white: the pictures of step C), each breathing a little;
 *   one instanced mesh, additive, its strength the magic's (`material.opacity`, ./magic.ts SHAFT_LIGHT);
 * - the surface seen from below: a sheet high over her with ripples of light running over it and the sun's bright patch,
 *   going with her; the haze of the water takes it far off. One mesh.
 * Geometry, not a pass over the screen (a radial blur of the screen from the sun, as some do, would be a full-screen
 * pass more each frame on the phone): two draw calls.
 */

/** How much brighter than the magic's opacity a ray is at its brightest (the opacity is the old shafts' scale). */
export const RAY_GAIN = 6.5;
/** m: the cells the rays stand in (one in a cell, by a hash), and how many cells round her have one. */
export const RAY_CELL = 7, RAY_REACH = 3;
/** m: a ray's height, its width at the floor and at the surface; the camera sees none nearer than RAY_NEAR. */
export const RAY_H = 26, RAY_W0 = 2.0, RAY_W1 = 4.2, RAY_NEAR = 6;
/** m over the floor where the surface is seen. */
export const SURFACE_UP = 20;

const RAY_VERTEX = (vs: string) => 'varying vec2 vRay;\nvarying vec3 vRayW;\nvarying float vRayK;\nattribute float rayK;\n' + vs.replace('#include <begin_vertex>',
  '#include <begin_vertex>\n  vRay = uv;\n  vRayK = rayK;\n  vRayW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');

/** The rays: `n` instances, re-laid each frame round `at()`; `sway(time)` moves and breathes them. */
export function buildRays(scene: THREE.Scene, at: () => THREE.Vector3, colour = '#fff6dc', gain = 1) {
  // two sheets crossed, each from the floor (v 0) up to the surface (v 1), wider up
  const sheet = (turn: number) => {
    const g = new THREE.BufferGeometry();
    const p = [-RAY_W0 / 2, 0, 0, RAY_W0 / 2, 0, 0, RAY_W1 / 2, RAY_H, 0, -RAY_W1 / 2, RAY_H, 0];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.rotateY(turn);
    return g;
  };
  const a = sheet(0), b = sheet(Math.PI / 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...a.getAttribute('position').array, ...b.getAttribute('position').array], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([...a.getAttribute('uv').array, ...b.getAttribute('uv').array], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const side = RAY_REACH * 2 + 1, n = side * side;
  const k = new Float32Array(n).fill(0);
  geo.setAttribute('rayK', new THREE.InstancedBufferAttribute(k, 1));
  const mat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.035, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = RAY_VERTEX(sh.vertexShader);
    sh.fragmentShader = 'varying vec2 vRay;\nvarying vec3 vRayW;\nvarying float vRayK;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
  // soft across, faded at the floor, brightest up by the surface, none near the camera
  float across = pow(sin(3.14159 * vRay.x), 2.0);
  float up = smoothstep(0.0, 0.35, vRay.y) * mix(0.45, 1.0, vRay.y);
  float near = smoothstep(${RAY_NEAR.toFixed(1)}, ${(RAY_NEAR * 2.2).toFixed(1)}, distance(vRayW, cameraPosition));
  diffuseColor.a *= ${(RAY_GAIN * gain).toFixed(2)} * across * up * near * vRayK;
  #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `sea-rays-${gain}`;
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.name = 'light-shafts'; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
  scene.add(mesh);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1);
  const hash = (i: number, j: number) => mulberry32((i * 73856093) ^ (j * 19349663))();
  const sway = (time: number) => {
    const h = at(), ci = Math.round(h.x / RAY_CELL), cj = Math.round(h.z / RAY_CELL);
    let i = 0;
    for (let di = -RAY_REACH; di <= RAY_REACH; di++) for (let dj = -RAY_REACH; dj <= RAY_REACH; dj++) {
      const gi = ci + di, gj = cj + dj, r = hash(gi, gj), r2 = hash(gj + 7, gi - 3);
      // a ray in some cells only; at the edge of the reach they fade, so none pops in
      const edge = Math.max(Math.abs(di), Math.abs(dj)) === RAY_REACH ? 0.35 : 1;
      const on = r < 0.55 ? (0.6 + 0.4 * Math.sin(time * (0.35 + r2 * 0.4) + r * 20)) * edge : 0;
      k[i] = on;
      p.set((gi + (r2 - 0.5) * 0.8) * RAY_CELL, h.y - 6, (gj + (r - 0.5) * 0.8) * RAY_CELL);
      // all slanted the same way, as from one sun, swaying a little
      mesh.setMatrixAt(i++, m4.compose(p, q.setFromEuler(e.set(0.22 + Math.sin(time * 0.25 + r * 9) * 0.03, 0.6 + r2 * 0.6, 0.12)), s));
    }
    mesh.instanceMatrix.needsUpdate = true;
    (geo.getAttribute('rayK') as THREE.InstancedBufferAttribute).needsUpdate = true;
  };
  sway(0);
  return { mesh, sway };
}

/** The winter's light from above (WORLD-31, docs/worlds/seasons.md «Море»: colder and whiter): the rays' and the surface's. */
export const WINTER_RAY_COLOUR = '#f2f8ff';
/** m: the floes of the winter's ice and how much of the surface is open (the polynyas). */
export const ICE_CELL = 9, ICE_OPEN = 0.16;

/**
 * The ice on the surface in the winter (the concept «sea-ice»: pale polygon floes, thin dark-blue cracks, bright open
 * polynyas), drawn by the surface's own shader over its ripples while `uIce` is 1: no draw call, no triangle.
 */
const ICE_GLSL = `
  if (uIce > 0.5) {
    vec2 ic = vSurfW.xz / ${ICE_CELL.toFixed(1)};
    vec2 cell = floor(ic), f = fract(ic);
    float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y)), c = cell + o;
      vec2 r = o + vec2(iceHash(c), iceHash(c + 17.0)) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = c; } else if (d < d2) d2 = d;
    }
    float edge = sqrt(d2) - sqrt(d1);
    float h = iceHash(id + 5.0);
    // a floe: its own pale tint - white, blue or a little rose - with the ripples' light showing through it
    vec3 floe = mix(vec3(0.74, 0.88, 0.96), vec3(0.9, 0.96, 1.0), iceHash(id + 9.0));
    floe = mix(floe, vec3(0.93, 0.86, 0.96), step(0.8, iceHash(id + 23.0)) * 0.6);
    // some floes are open water: the polynyas, lighter than the sea - the sky through them
    float open = step(h, ${ICE_OPEN.toFixed(2)});
    vec3 hole = mix(diffuseColor.rgb, vec3(0.93, 1.0, 1.0), 0.75);
    vec3 iced = mix(floe, hole, open);
    // the cracks between floes, and a white rim of snow round a polynya
    iced = mix(vec3(0.3, 0.56, 0.74), iced, smoothstep(0.0, 0.07, edge));
    iced = mix(iced, vec3(0.97, 0.99, 1.0), open * (1.0 - smoothstep(0.07, 0.24, edge)));
    diffuseColor.rgb = mix(diffuseColor.rgb, iced, 0.85);
  }`;

/** The surface over her seen from below: ripples of light running over it, the sun's patch; it goes with `at()`. */
export function buildSurface(scene: THREE.Scene, at: () => THREE.Vector3, floorY: () => number, sun: THREE.Vector3, ice = false) {
  const geo = new THREE.PlaneGeometry(260, 260, 1, 1).rotateX(Math.PI / 2);
  const time = { value: 0 };
  const mat = new THREE.MeshBasicMaterial({ color: '#4fbfd8', fog: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.uniforms.uIce = { value: ice ? 1 : 0 };
    sh.uniforms.uSun = { value: sun.clone().setY(0).normalize() };
    sh.vertexShader = 'varying vec3 vSurfW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSurfW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime;\nuniform float uIce;\nuniform vec3 uSun;\nvarying vec3 vSurfW;\nfloat iceHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  // the ripples: a net of light running over it, two layers drifting apart
  vec2 p = vSurfW.xz * 0.16;
  float r = 0.0;
  for (int i = 0; i < 2; i++) {
    vec2 q = p * (1.0 + float(i) * 0.7) + vec2(uTime * (0.12 + 0.05 * float(i)), -uTime * 0.09);
    q += vec2(sin(q.y * 1.7 + uTime * 0.6), cos(q.x * 1.5 - uTime * 0.5)) * 0.6;
    float a = sin(q.x * 2.2) + sin(q.y * 2.0) + sin((q.x + q.y) * 1.4);
    r += pow(clamp(1.0 - abs(a) * 0.9, 0.0, 1.0), 9.0);
  }
  // the sun's bright patch, a little toward it from overhead
  vec2 sunAt = cameraPosition.xz + uSun.xz * 10.0;
  float glow = exp(-dot(vSurfW.xz - sunAt, vSurfW.xz - sunAt) / 160.0);
  // a little lighter toward overhead (the window of the sky), the net of light over it, the sun's patch
  float over = exp(-dot(vSurfW.xz - cameraPosition.xz, vSurfW.xz - cameraPosition.xz) / 900.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.9, 0.95), over * 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 1.0, 1.0), clamp(r * 0.62 + glow * 0.7, 0.0, 1.0));
${ICE_GLSL}`);
  };
  mat.customProgramCacheKey = () => 'sea-surface';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sea-surface'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    mesh,
    update(t: number) {
      time.value = t;
      const h = at();
      mesh.position.set(h.x, floorY() + SURFACE_UP, h.z);
    },
  };
}
