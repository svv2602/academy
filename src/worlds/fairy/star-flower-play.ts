/**
 * The star flower in the world (./star-flower.ts has its place, arc and rings): a big flower by the spawn meadow, its
 * button «🌸 Летіти». The flight itself is shared (src/game/star-flight-play.ts). Our own figures (colours baked in the
 * vertices), no shadow: the flower is one mesh.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createStarFlight, type StarFlightHost } from '../../game/star-flight-play';
import type { WorldScope } from '../../game/scope';
import { CAPS, DRAW_R, placed as mush } from './mushrooms';
import { BUTTON_R, FLOWER, HEAD_H, MARK, RING_AT, RING_OFF, path } from './star-flower';

const C = { stem: '#4f9b4a', leaf: '#62b85a', petal: '#ff8fc7', petal2: '#ffb7dd', heart: '#ffd24a' };
const PETALS = 10;
/** m: the flower is drawn from this near. */
const SEEN_R = 70;

function paint(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}

/** The flower, its foot at the origin: a stem, two leaves, a head of PETALS petals facing the spawn and a golden heart. */
export function flowerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paint(new THREE.CylinderGeometry(0.2, 0.3, HEAD_H, 7).translate(0, HEAD_H / 2, 0), C.stem),
    paint(new THREE.SphereGeometry(0.7, 6, 4).scale(1.5, 0.28, 0.6).rotateZ(0.5).translate(0.85, 1.0, 0), C.leaf),
    paint(new THREE.SphereGeometry(0.6, 6, 4).scale(1.4, 0.26, 0.55).rotateZ(-0.45).rotateY(2.6).translate(-0.7, 1.7, 0.45), C.leaf),
  ];
  // the head leans a little to the south-west (to the spawn), its petals in a ring round the heart
  const heads: THREE.BufferGeometry[] = [paint(new THREE.SphereGeometry(0.62, 10, 8).scale(1, 1, 0.7).translate(0, 0, 0.18), C.heart)];
  for (let i = 0; i < PETALS; i++) {
    const a = (i / PETALS) * Math.PI * 2;
    heads.push(paint(new THREE.SphereGeometry(0.62, 7, 5).scale(0.62, 1.15, 0.3).translate(0, 1.15, 0).rotateZ(-a), i % 2 ? C.petal : C.petal2));
  }
  const h = mergeGeometries(heads, false)!;
  h.scale(1.5, 1.5, 1.5);   // a big flower: the landmark of the meadow, its head in the frame from the first steps
  h.rotateX(Math.PI / 2 - 0.5);   // the face up and towards the spawn, not straight up
  h.rotateY(0.55);
  h.translate(0, HEAD_H + 0.25, 0);
  parts.push(h);
  const m = mergeGeometries(parts, false)!;
  m.computeBoundingSphere();
  return m;
}

export { ringGeometry } from '../../game/star-flight-play';

export function createStarFlower(host: StarFlightHost, scope: WorldScope) {
  const { g } = host;
  const ground = g.groundY(FLOWER.x, FLOWER.z);
  const flower = new THREE.Mesh(flowerGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#ff6fb1', emissiveIntensity: 0.12 }));
  flower.position.set(FLOWER.x, ground, FLOWER.z);
  flower.castShadow = false; flower.name = 'star-flower';
  g.scene.add(flower);
  g.ground.block(FLOWER.x, FLOWER.z, FLOWER.stem + 0.2);
  scope.own(() => { g.scene.remove(flower); flower.geometry.dispose(); (flower.material as THREE.Material).dispose(); });

  const flight = createStarFlight(host, scope, {
    mark: MARK, path, ringAt: RING_AT, ringOff: RING_OFF,
    at: new THREE.Vector3(FLOWER.x, ground, FLOWER.z), r: BUTTON_R, labels: ['flower_go', 'flower_go_paid', 'flower_short'], record: 'flower',
  });
  return {
    spots: flight.spots,
    update(dt: number) {
      // far from them the flower and the mushrooms are not drawn (a call each): the flower is the landmark of the meadow, seen from afar
      const p = g.hero.root.position;
      flower.visible = Math.hypot(p.x - FLOWER.x, p.z - FLOWER.z) < SEEN_R;
      if (mush.mesh) mush.mesh.visible = Math.hypot(p.x - CAPS[0].x, p.z - CAPS[0].z) < DRAW_R;
      flight.update(dt);
    },
    debug: flight.debug,
  };
}
