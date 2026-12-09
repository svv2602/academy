/**
 * One painted shape of many parts (the plan of the sea's look, step B): every part its own colour and glow in the
 * vertices, the whole merged into one geometry drawn with one material - a landmark of a dozen parts is one draw call
 * (and one for its shadow), whatever its colours. The faces are flat (docs/worlds/style.md: faceted); the glow is
 * emissive from the material, the light of the world is not touched (WORLD-09: only materials shine).
 */
import * as THREE from 'three';
import { LAMP_UP, uLamps } from '../../game/daytime';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export class Paint {
  private readonly parts: THREE.BufferGeometry[] = [];

  /**
   * Adds `geo` (moved by `at` if given) in `colour`, shining `glow` (0 = none, 1 = its colour at full); `both`: seen from
   * both sides (a thin shell, a fan) - its faces once more, turned the other way.
   */
  add(geo: THREE.BufferGeometry, colour: THREE.ColorRepresentation, glow = 0, at?: THREE.Matrix4, both = false): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    if (at) g.applyMatrix4(at);
    if (both) {
      const a = g.getAttribute('position').array as Float32Array, back = new Float32Array(a.length);
      // each triangle's corners in the other order: its face turned
      for (let t = 0; t < a.length; t += 9) { back.set(a.subarray(t, t + 3), t); back.set(a.subarray(t + 6, t + 9), t + 3); back.set(a.subarray(t + 3, t + 6), t + 6); }
      g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...back], 3));
    }
    const n = g.getAttribute('position').count, c = new THREE.Color(colour);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(new Array<number>(n).fill(glow), 1));
    this.parts.push(g);
    return this;
  }

  /**
   * Adds `geo` coloured vertex by vertex: `colourOf(x, y, z, c)` sets `c` for each corner by its place in `geo` (before
   * `at`) - a shimmer over a shell; it shines `glow`.
   */
  shade(geo: THREE.BufferGeometry, colourOf: (x: number, y: number, z: number, c: THREE.Color) => void, glow = 0, at?: THREE.Matrix4): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    const pos = g.getAttribute('position'), n = pos.count, col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) { colourOf(pos.getX(i), pos.getY(i), pos.getZ(i), c); col.set([c.r, c.g, c.b], i * 3); }
    if (at) g.applyMatrix4(at);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(new Array<number>(n).fill(glow), 1));
    this.parts.push(g);
    return this;
  }

  /** Adds a geometry painted already (made by `geometry()` of another Paint), its colours and glow kept, moved by `at`. */
  keep(geo: THREE.BufferGeometry, at?: THREE.Matrix4): this {
    const g = geo.clone();
    if (!g.getAttribute('color') || !g.getAttribute('glow')) throw new Error('paint: keep wants a painted geometry');
    if (g.getAttribute('normal')) g.deleteAttribute('normal');
    if (at) g.applyMatrix4(at);
    this.parts.push(g);
    return this;
  }

  /** How many triangles so far. */
  get triangles(): number { return this.parts.reduce((s, g) => s + g.getAttribute('position').count / 3, 0); }

  /** The merged geometry, its faces flat. */
  geometry(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts);
    if (!g) throw new Error('paint: the parts did not merge');
    g.computeVertexNormals();
    return g;
  }

  /** One mesh of it all, named, with the shared material. */
  mesh(name: string, material = paintMaterial()): THREE.Mesh {
    const m = new THREE.Mesh(this.geometry(), material);
    m.name = name; m.castShadow = true; m.receiveShadow = true;
    return m;
  }
}

let shared: THREE.MeshStandardMaterial | null = null;

/**
 * Wood (the customer's «оба», 2026-12-07, of the ship in more detail): a painted part given a glow below zero is wood of
 * that code - its planks' seams, each plank a tone of its own and a soft grain along it, drawn by the material from the
 * place in the world, so the planks cost no triangles. `floor` - planks lying along z (floors, ceilings, decks: seams
 * across x), `wall` - planks lying flat one over another (walls, a hull: seams up y), `beam` - beams and posts (grain only).
 */
export const WOOD = { floor: -1, wall: -2, beam: -3 } as const;
/** m: the planks' widths - the floors' (along x), the walls' (up y). */
export const PLANK = { floor: 0.55, wall: 0.32 } as const;
/** The vertex part of the painted materials: the glow, and the place in the world (for the wood). */
export const PAINT_VERTEX = (vs: string) => 'attribute float glow;\nvarying float vGlow;\nvarying vec3 vWPos;\n' + vs.replace('#include <begin_vertex>',
  '#include <begin_vertex>\n  vGlow = glow;\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
/** The fragment's head of the painted materials. */
export const PAINT_FRAGMENT_HEAD = 'varying float vGlow;\nvarying vec3 vWPos;\nfloat paintHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }\n';
/** The wood of a part whose glow is a code of WOOD (in the place of the emissive map, before the light). */
export const WOOD_FRAGMENT = `
  if (vGlow < -0.5) {
    float code = floor(-vGlow + 0.5);
    float across = code < 1.5 ? vWPos.x / ${PLANK.floor.toFixed(2)} : code < 2.5 ? vWPos.y / ${PLANK.wall.toFixed(2)} : 0.0;
    float along = code < 1.5 ? vWPos.z : code < 2.5 ? vWPos.x + vWPos.z : vWPos.y + vWPos.x * 0.7 + vWPos.z * 0.7;
    float id = floor(across), f = fract(across);
    float seam = code < 2.5 ? smoothstep(0.0, 0.05, f) * smoothstep(1.0, 0.95, f) : 1.0;
    // a floor plank's ends: a seam across it every 3.2 m, staggered plank by plank (the walls' planks run whole)
    float ends = code < 1.5 ? smoothstep(0.0, 0.01, abs(fract(along / 3.2 + paintHash(id)) - 0.5) - 0.49) : 1.0;
    // a soft grain along the plank: long waves, a plank's own
    float grain = 0.5 + 0.5 * sin(along * 3.2 + sin(along * 0.9 + id * 5.3) * 1.6 + id * 3.1);
    float tone = 0.84 + 0.26 * paintHash(id + code * 17.0);
    diffuseColor.rgb *= mix(0.5, 1.0, seam * ends) * tone * (0.92 + 0.1 * grain);
  }
  totalEmissiveRadiance += diffuseColor.rgb * max(vGlow, 0.0);`;

/** The material of every painted shape: its colour from the vertices, its glow from the vertices too (or its wood). One for the world. */
export function paintMaterial(): THREE.MeshStandardMaterial {
  if (shared) return shared;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = PAINT_VERTEX(sh.vertexShader);
    sh.fragmentShader = PAINT_FRAGMENT_HEAD + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + WOOD_FRAGMENT);
  };
  m.customProgramCacheKey = () => 'sea-paint|glow|wood';
  shared = m;
  return m;
}

/** What the magic does to a lifted painted shape (./magic.ts: the castle with the Pearl back); 0 each - nothing. */
export interface PaintLift {
  /** More of each colour shining. */
  lift: { value: number };
  /** The shimmer of mother-of-pearl over its faces: a soft rainbow that turns with the faces' angle to the eye. */
  nacre: { value: number };
  /** How many times more its pearls shine (a glow of GLOWING and more), and how much turquoise light its windows (WINDOW and more) give. */
  lights: { value: number };
}
/** The glow from which a painted part counts as a light of the shape (the castle's tower bodies glow 0.1, its pearls 0.4 and more). */
export const GLOWING = 0.3;
/** The glow from which it is a window (the castle's glow 0.75; its pearls less). */
export const WINDOW = 0.7;

/**
 * The painted material with a light of its own over the vertices' glow (`PaintLift`). A shape that the magic lights is
 * drawn with it instead of the shared one - its own program, the same draw calls.
 */
export function liftedPaintMaterial(u: PaintLift): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  m.name = 'sea-paint-lifted';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLift = u.lift; sh.uniforms.uNacre = u.nacre; sh.uniforms.uLights = u.lights; sh.uniforms.uLamps = uLamps;
    sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGlow = glow;');
    sh.fragmentShader = 'uniform float uLift;\nuniform float uNacre;\nuniform float uLights;\nuniform float uLamps;\nvarying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  // its lights (windows: a glow of WINDOW and more) shine turquoise, not white; its pearls brighter
  float isWindow = step(${WINDOW.toFixed(2)}, vGlow), isLight = step(${GLOWING.toFixed(2)}, vGlow) - isWindow;
  totalEmissiveRadiance += diffuseColor.rgb * (vGlow * (1.0 + uLights * isLight) + uLift) + vec3(0.05, 0.7, 0.8) * uLights * isWindow;
  // at evening and night its windows shine up as every world's lamps (src/game/daytime.ts uLamps)
  totalEmissiveRadiance += diffuseColor.rgb * vGlow * ${LAMP_UP.toFixed(2)} * uLamps * isWindow;
  // mother-of-pearl: each face tinted a colour of the rainbow by its angle to the eye - its own colour shifts, nothing
  // white is added (added, the shimmer washed the castle out: the pictures of 2026-11-22)
  float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
  vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (edge * 1.6 + vViewPosition.y * 0.04 + vec3(0.0, 0.33, 0.67)));
  diffuseColor.rgb *= mix(vec3(1.0), 0.45 + rainbow * 0.8, uNacre * (1.0 - isWindow));`);
  };
  m.customProgramCacheKey = () => 'sea-paint|glow|lift|nacre|lamps';
  return m;
}

/** A matrix: at (x, y, z), turned `yaw` about up (and `tilt` about x, `roll` about z, in that order before the yaw), scaled `s`. */
export function place(x: number, y: number, z: number, yaw = 0, s: number | THREE.Vector3 = 1, tilt = 0, roll = 0): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, roll, 'YXZ'));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, typeof s === 'number' ? new THREE.Vector3(s, s, s) : s);
}
