/**
 * The leaf of the forest in the world (./leaf-flight.ts has the stump, the arc and the rings): a big autumn leaf standing
 * on a stump by the way to the stream, its button «🍁 Летіти». In the air it lies flat under her and carries her; the
 * flight itself is shared (src/game/star-flight-play.ts). Our own figures (colours baked in the vertices), no shadow: the
 * stump is one mesh, the leaf another. The leaf takes no snow in the winter: it must be seen from where she comes.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createStarFlight, type StarFlightHost } from '../../game/star-flight-play';
import type { WorldScope } from '../../game/scope';
import { LEAF_ARC, LEAF_BUTTON_R, LEAF_CAM, LEAF_FADE_BEYOND, LEAF_RING_AT, LEAF_RING_OFF, MARK, STUMP, leafPath } from './leaf-flight';

const C = { bark: '#6b4a32', wood: '#d9a066', ring: '#a8743a', leaf: '#ff9a2e', leafIn: '#ffc23a', vein: '#c0561c' };
/** m: the stump and its leaf are drawn from this near. */
const SEEN_R = 45;
/** m: the leaf's middle over the top of the stump where it stands, and under her feet in the air. */
const STANDS = 1.35, UNDER = 0.12;

function paint(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}

/** The stump, its foot at the origin: the bark, the cut top with a year's ring or two, roots off its foot. */
export function stumpGeometry(): THREE.BufferGeometry {
  const { r, h } = STUMP;
  const parts: THREE.BufferGeometry[] = [
    paint(new THREE.CylinderGeometry(r, r * 1.15, h, 9, 1, true).translate(0, h / 2, 0), C.bark),
    paint(new THREE.CircleGeometry(r, 9).rotateX(-Math.PI / 2).translate(0, h, 0), C.wood),
  ];
  for (const k of [0.35, 0.68]) parts.push(paint(new THREE.RingGeometry(r * k, r * (k + 0.07), 18).rotateX(-Math.PI / 2).translate(0, h + 0.005, 0), C.ring));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    parts.push(paint(new THREE.ConeGeometry(0.2, 0.9, 5).rotateZ(-Math.PI / 2).translate(r + 0.3, 0.1, 0).rotateY(a), C.bark));
  }
  return mergeGeometries(parts, false)!;
}

/** A maple leaf in the x-y plane, its tip up, its middle at the origin: some 2.6 m across, seen from both sides. */
export function leafGeometry(): THREE.BufferGeometry {
  // the right half from the stem's foot to the tip, mirrored into the left
  const half: [number, number][] = [[0, -0.85], [0.62, -1.0], [0.55, -0.55], [1.3, -0.2], [1.0, 0.05], [1.2, 0.6], [0.62, 0.5], [0.45, 0.75], [0, 1.4]];
  const outline = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number])];
  const shape = (k: number) => new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * k, y * k)));
  const parts: THREE.BufferGeometry[] = [paint(new THREE.ShapeGeometry(shape(1)), C.leaf)];
  // the lighter heart and the veins, a hair off both faces
  for (const side of [-0.012, 0.012]) {
    parts.push(paint(new THREE.ShapeGeometry(shape(0.55)).translate(0, 0, side), C.leafIn));
    for (const [x, y] of [[0, 1.2], [1.0, 0.45], [-1.0, 0.45], [0.95, -0.2], [-0.95, -0.2]]) {
      const from = new THREE.Vector2(0, -0.6), len = Math.hypot(x, y - from.y);
      parts.push(paint(new THREE.PlaneGeometry(0.06, len).translate(0, len / 2, 0).rotateZ(Math.atan2(-x, y - from.y)).translate(from.x, from.y, side * 2), C.vein));
    }
  }
  parts.push(paint(new THREE.CylinderGeometry(0.05, 0.07, 0.6, 5).translate(0, -1.1, 0), C.vein));
  const m = mergeGeometries(parts, false)!;
  m.computeVertexNormals();
  return m;
}

export function createLeafFlight(host: StarFlightHost, scope: WorldScope) {
  const { g } = host;
  const ground = g.groundY(STUMP.x, STUMP.z);
  const stump = new THREE.Mesh(stumpGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
  stump.position.set(STUMP.x, ground, STUMP.z);
  stump.castShadow = false; stump.name = 'forest-stump';
  const leaf = new THREE.Mesh(leafGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, emissive: '#ff7a1a', emissiveIntensity: 0.22 }));
  leaf.name = 'forest-leaf'; leaf.castShadow = false; leaf.rotation.order = 'YXZ';
  leaf.userData.snowK = 0;   // src/game/snow.ts: it stays as it is
  g.scene.add(stump, leaf);
  g.ground.block(STUMP.x, STUMP.z, STUMP.r + 0.2);
  /** Standing on the stump, its face to where she comes from (the north), leaning back a little. */
  const rest = () => { leaf.position.set(STUMP.x, ground + STUMP.h + STANDS, STUMP.z); leaf.rotation.set(-0.15, Math.PI, 0); };
  rest();
  scope.own(() => {
    g.scene.remove(stump, leaf);
    for (const m of [stump, leaf]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  });

  let carrying = false;
  const flight = createStarFlight(host, scope, {
    mark: MARK, path: leafPath, ringAt: LEAF_RING_AT, ringOff: LEAF_RING_OFF,
    at: new THREE.Vector3(STUMP.x, ground, STUMP.z), r: LEAF_BUTTON_R, labels: ['forest_leaf_go', 'forest_leaf_go_paid', 'forest_leaf_short'], record: 'leaf',
    fadeBeyond: LEAF_FADE_BEYOND, cam: LEAF_CAM,
    carry(at, heading) {
      carrying = at !== null;
      if (!at) { rest(); return; }
      leaf.position.set(at.x, at.y - UNDER, at.z);
      leaf.rotation.set(Math.PI / 2, heading, 0);   // flat, its tip the way she flies
    },
  });
  let clock = 0;
  return {
    spots: flight.spots,
    /** In the air on the leaf: what stands on the ground may hide then (./index.ts). */
    aloft: () => carrying,
    update(dt: number) {
      const p = g.hero.root.position, near = Math.hypot(p.x - STUMP.x, p.z - STUMP.z) < SEEN_R;
      stump.visible = near;
      leaf.visible = near || carrying;
      flight.update(dt);
      // it sways a little where it stands: a thing that asks to be touched
      if (!carrying) { clock += dt; leaf.rotation.z = Math.sin(clock * 1.6) * 0.07; }
    },
    debug: { ...flight.debug, arc: LEAF_ARC },
  };
}
