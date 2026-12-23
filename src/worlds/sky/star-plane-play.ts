/**
 * The paper plane of the islands in the world (./star-plane.ts has the stand, the arc and the rings): a big folded plane,
 * its nose up, on a stone stand with a golden rim, its button «✈️ Летіти». In the air it lies under her and carries her
 * and the cat; the flight itself is shared (src/game/star-flight-play.ts). Our own figures (colours baked in the vertices),
 * no shadow: the stand is one mesh, the plane another. The plane takes no snow in the winter: it must be seen from afar.
 */
import * as THREE from 'three';
import { createStarFlight, type StarFlightHost } from '../../game/star-flight-play';
import type { WorldScope } from '../../game/scope';
import { paint, paintMaterial, type Part } from './landmarks';
import { AFTER_FINALE, MARK, PLANE_ARC, PLANE_BUTTON_R, PLANE_CAM, PLANE_FADE_BEYOND, PLANE_LAND, PLANE_RING_AT, PLANE_RING_OFF, STAND, planePath } from './star-plane';

const C = { stone: '#e4e0f2', dark: '#b9aed6', gold: '#ffd166', wing: '#ff8258', edge: '#ffd98a', fold: '#d95a3c' } as const;
/** m: the stand and its plane are drawn from this near: the sky has no call to spare from the other islands. */
const SEEN_R = 45;
/** m: the plane's middle over the top of the stand; under her feet in the air. rad: its nose up on the stand. */
const STANDS = 0.95, UNDER = 0.1, NOSE_UP = 0.5;
/** Where the cat sits on the plane, m to her left and behind her; where it stands once they are down. */
const CAT = { left: 0.75, back: 0.75 } as const, CAT_DOWN = { x: PLANE_LAND.x - 1, z: PLANE_LAND.z + 0.3 } as const;

/** The stand, its foot at the origin: a foot, a column, a golden rim round its top. */
export function standGeometry(): THREE.BufferGeometry {
  const { r, h } = STAND;
  return paint([
    [new THREE.CylinderGeometry(r * 1.05, r * 1.2, 0.2, 10).translate(0, 0.1, 0), C.dark],
    [new THREE.CylinderGeometry(r * 0.7, r * 0.85, h - 0.35, 10).translate(0, 0.2 + (h - 0.35) / 2, 0), C.stone],
    [new THREE.CylinderGeometry(r, r * 0.8, 0.15, 10).translate(0, h - 0.075, 0), C.stone],
    [new THREE.TorusGeometry(r, 0.06, 5, 16).rotateX(Math.PI / 2).translate(0, h - 0.05, 0), C.gold],
  ]);
}

/** The paper plane, its nose to +z, its wings flat at y 0: some 3 m long and 2.7 m across, seen from both sides. */
export function planeGeometry(): THREE.BufferGeometry {
  const nose = [0, 0, 1.75], parts: Part[] = [];
  const face = (colour: string, ...p: readonly number[][]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
    g.computeVertexNormals();
    parts.push([g, colour]);
  };
  for (const s of [-1, 1]) {
    // the wing from the fold to its light edge, then the edge; the wings rise a little to their tips
    face(C.wing, nose, [s * 0.12, 0, -1.25], [s * 1.05, 0.13, -1.25]);
    face(C.edge, nose, [s * 1.05, 0.13, -1.25], [s * 1.35, 0.17, -1.25]);
    // the fold under it, down to the keel
    face(C.fold, nose, [s * 0.12, 0, -1.25], [0, -0.55, -1.1]);
  }
  return paint(parts);
}

export interface PlaneHost extends StarFlightHost {
  /** A task in the world is open: the stand and the plane are out of its frame. */
  readonly hidden?: () => boolean;
}

export function createStarPlane(host: PlaneHost, scope: WorldScope) {
  const { g } = host;
  const ground = g.groundY(STAND.x, STAND.z);
  const stand = new THREE.Mesh(standGeometry(), paintMaterial());
  stand.position.set(STAND.x, ground, STAND.z);
  stand.castShadow = false; stand.name = 'sky-plane-stand';
  const plane = new THREE.Mesh(planeGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, flatShading: true, emissive: '#ff6a3a', emissiveIntensity: 0.18 }));
  plane.name = 'sky-plane'; plane.castShadow = false; plane.rotation.order = 'YXZ';
  plane.userData.snowK = 0;   // src/game/snow.ts: it stays as it is
  g.scene.add(stand, plane);
  g.ground.block(STAND.x, STAND.z, STAND.r + 0.2);
  /** On the stand, its nose up and out over the clouds, its wing to where she comes from after the finale. */
  const out = Math.atan2(STAND.x - AFTER_FINALE.x, STAND.z - AFTER_FINALE.z) - 0.7;
  const rest = () => { plane.position.set(STAND.x, ground + STAND.h + STANDS, STAND.z); plane.rotation.set(-NOSE_UP, out, 0); };
  rest();
  scope.own(() => {
    g.scene.remove(stand, plane);
    stand.geometry.dispose(); plane.geometry.dispose(); (plane.material as THREE.Material).dispose();
  });

  let carrying = false;
  const flight = createStarFlight(host, scope, {
    mark: MARK, path: planePath, ringAt: PLANE_RING_AT, ringOff: PLANE_RING_OFF,
    at: new THREE.Vector3(STAND.x, ground, STAND.z), r: PLANE_BUTTON_R, label: 'sky_plane_go',
    fadeBeyond: PLANE_FADE_BEYOND, cam: PLANE_CAM,
    carry(at, heading) {
      const cat = g.cat.root;
      carrying = at !== null;
      if (!at) {
        rest();
        cat.position.set(CAT_DOWN.x, g.groundY(CAT_DOWN.x, CAT_DOWN.z), CAT_DOWN.z);
        return;
      }
      plane.position.set(at.x, at.y - UNDER, at.z);
      plane.rotation.set(0, heading, g.hero.model.rotation.z);
      // the cat flies with her: left to itself it would run after her over the sea of clouds, far below
      const s = Math.sin(heading), c = Math.cos(heading);
      cat.position.set(at.x + c * CAT.left - s * CAT.back, at.y, at.z - s * CAT.left - c * CAT.back);
      cat.rotation.y = heading;
    },
  });
  let clock = 0;
  return {
    spots: flight.spots,
    /** In the air on the plane. */
    aloft: () => carrying,
    update(dt: number) {
      const p = g.hero.root.position, near = Math.hypot(p.x - STAND.x, p.z - STAND.z) < SEEN_R && !host.hidden?.();
      stand.visible = near;
      plane.visible = near || carrying;
      flight.update(dt);
      // it sways a little where it stands: a thing that asks to be touched
      if (!carrying) { clock += dt; plane.rotation.z = Math.sin(clock * 1.6) * 0.07; }
    },
    debug: { ...flight.debug, arc: PLANE_ARC },
  };
}
