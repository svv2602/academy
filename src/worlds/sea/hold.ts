import * as THREE from 'three';
import { speaking } from '../../core/audio';
import type { Game } from '../../game/context';
import { petPlace } from '../../game/pets';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { HOLD } from './layout';
import { PORTHOLE } from './voyage';
import { holdLook, WOOD } from './hold-look';
import { Paint } from './paint';
import { colliders, inHold } from './terrain';

/**
 * The hold of the sunken ship (the customer's word of 2026-11-27: the door on the ship's side led nowhere - a secret
 * place to explore behind it, as the first world's room of the house). A room far past the map (HOLD, ./layout.ts); the
 * door of the captain's cabin leads into it once Pantsyr's pearl is back (he says the door is open: pantsyr_half_finish),
 * under a short white fade, and out again by its door inside. Flooded, as all the sea: she swims in it too.
 *
 * Inside: planks, the ribs of the hull, the deck beams overhead, two portholes with the light of the sea, a lantern
 * hanging from a beam, a map pinned to the wall, barrels - and the world's chest (ship_chest, ./secrets.ts). The first
 * time in, the cat says where she is (sea_hold_in). The whole room is one painted mesh, drawn only with her in it; while
 * she is in it the camera sees HOLD_FAR m at most - else the whole sea, far off past its edge, was drawn behind its walls
 * (the first world's room: 309 -> 136 calls, docs/perf.md).
 */

/** m: the room's walls are this high; the camera's distance behind her inside; how far the camera sees inside. */
export const HOLD_H = 3.2, HOLD_CAM = 4.2, HOLD_FAR = 24;
/** m from the back wall to the wall of deep water seen through the big porthole. */
export const SEA_BEYOND = 5;
/** m from the front wall to where she stands inside its door (and its spot), the spot's reach there. */
export const DOOR_IN = 1.1, DOOR_IN_R = 1.6;
/** m out from the cabin's door where she comes out, facing away from the ship; the camera turned by EXIT_CAM_TURN round her, beside the hull, not in it. */
export const EXIT_OUT = 1.8, EXIT_CAM_TURN = -1.0;
/** The flag of the cat's word the first time in (the world's part of the save). */
export const HOLD_TOLD = 'told_hold';
/** s: the cat's word waits this long at most for the line that sounds to end. */
const WORD_WAIT = 8;

/** Where she stands inside the door, and where the chest stands (at the back, to the left, its lid to the room). */
export function holdOf() {
  const doorIn = { x: HOLD.x, z: HOLD.z + HOLD.half - DOOR_IN };
  const chest = { x: HOLD.x - 2.3, z: HOLD.z - 2.4 };
  const barrels = [{ x: HOLD.x + 3.3, z: HOLD.z - 3.2 }, { x: HOLD.x + 3.4, z: HOLD.z - 2.1 }, { x: HOLD.x + 2.5, z: HOLD.z - 3.4 }];
  // the captain's table with its candle (in the front right corner), the coil of rope (in the front left one)
  const table = { x: HOLD.x + 2.9, z: HOLD.z + 2.4 }, rope = { x: HOLD.x - 3.1, z: HOLD.z + 3.0 };
  return { doorIn, chest, chestFacing: Math.atan2(HOLD.x - chest.x, HOLD.z - chest.z), barrels, table, rope };
}

/**
 * The room in one painted geometry: floor, walls and ribs, deck beams, the door inside, portholes, lantern, map, barrels;
 * the planks' faces carry a code of wood in their glow (./hold-look.ts WOOD: the material draws seams and grain); iron
 * brackets on the ribs, rivets round the brass rings, the captain's table with a candle, a coil of rope, a hammock, a net
 * with shells (the customer's «оба», 2026-12-07, of the ship in more detail).
 */
export function holdGeometry(): THREE.BufferGeometry {
  const p = new Paint(), m4 = new THREE.Matrix4(), H = HOLD_H, S = HOLD.half;
  const at = (x: number, y: number, z: number, ry = 0) => m4.makeRotationY(ry).setPosition(HOLD.x + x, HOLD.y + y, HOLD.z + z);
  // the floor: planks along the room, a dark seam between them
  p.add(new THREE.PlaneGeometry(S * 2, S * 2).rotateX(-Math.PI / 2), '#8a6240', WOOD.floor, at(0, 0, 0));
  // the walls, seen from inside (planes turned in), and the ceiling of deck planks seen from under it only: the camera
  // behind her, when it stands outside, sees her through them (the first world's room)
  const wall = (ry: number) => new THREE.PlaneGeometry(S * 2, H).translate(0, H / 2, -S).rotateY(ry);
  [[Math.PI / 2, '#74502f'], [Math.PI, '#7a5534'], [-Math.PI / 2, '#74502f']].forEach(([ry, c]) => p.add(wall(ry as number), c as string, WOOD.wall, at(0, 0, 0)));
  // the back wall with the captain's big porthole cut through it (Pantsyr's voyage, ./voyage.ts): the sea seen beyond
  const back = new THREE.Shape().moveTo(-S, 0).lineTo(S, 0).lineTo(S, H).lineTo(-S, H).closePath();
  back.holes.push(new THREE.Path().absarc(PORTHOLE.x - HOLD.x, PORTHOLE.y, PORTHOLE.r, 0, Math.PI * 2, true));
  p.add(new THREE.ShapeGeometry(back, 24).translate(0, 0, -S), '#7a5534', WOOD.wall, at(0, 0, 0));
  p.add(new THREE.PlaneGeometry(S * 2, S * 2).rotateX(Math.PI / 2), '#6b4a2c', WOOD.floor, at(0, H, 0));
  // the ribs of the hull up the side walls, the deck beams across over them
  for (let z = -S + 0.9; z < S - 0.5; z += 1.6) {
    for (const side of [-1, 1]) {
      p.add(new THREE.BoxGeometry(0.22, H, 0.2), '#5a3d24', WOOD.beam, at(side * (S - 0.11), H / 2, z));
      // iron brackets round the rib, low and high, their bolts
      for (const y of [0.55, H - 0.55]) {
        p.add(new THREE.BoxGeometry(0.26, 0.09, 0.24), '#3b3a3a', 0, at(side * (S - 0.11), y, z));
        p.add(new THREE.SphereGeometry(0.03, 5, 3), '#6d6a66', 0.05, at(side * (S - 0.25), y, z));
      }
    }
    p.add(new THREE.BoxGeometry(S * 2, 0.22, 0.2), '#5a3d24', WOOD.beam, at(0, H - 0.11, z));
  }
  // the door inside the front wall
  p.add(new THREE.BoxGeometry(1.5, 2.3, 0.08), '#4a3020', 0, at(0, 1.15, S - 0.05));
  p.add(new THREE.BoxGeometry(1.2, 1.9, 0.06), '#5e3d26', 0, at(0, 1.0, S - 0.09));
  p.add(new THREE.SphereGeometry(0.07, 8, 6), '#f2c45a', 0.6, at(0.42, 1.0, S - 0.14));
  // the big porthole's brass ring, thick, both its faces seen (the camera looks through it)
  p.add(new THREE.TorusGeometry(PORTHOLE.r + 0.06, 0.09, 8, 28), '#c79a4a', 0.15, at(PORTHOLE.x - HOLD.x, PORTHOLE.y, -S + 0.02));
  rivets(p, PORTHOLE.x - HOLD.x, PORTHOLE.y, -S + 0.11, PORTHOLE.r + 0.06, 14, at);
  // the sea beyond it: sand going away under it, and a wall of deep water lit from above, kelp before it, far enough
  // that the friends swim between (./voyage.ts OUT)
  const far = SEA_BEYOND;
  p.shade(new THREE.PlaneGeometry(14, far).rotateX(-Math.PI / 2), (_x, _y, z, c) => c.set('#d9c48e').lerp(new THREE.Color('#5c8f96'), Math.min(1, -z / far + 0.5)), 0.25, at(0, -0.02, -S - far / 2));
  p.shade(new THREE.PlaneGeometry(14, 7), (_x, y, _z, c) => c.set('#0d4f6e').lerp(new THREE.Color('#5fd0e0'), Math.min(1, Math.max(0, (y + 3.5) / 7))), 0.8, at(0, 3.0, -S - far));
  for (const [x, h] of [[-2.6, 2.4], [-1.7, 1.6], [1.5, 2.0], [2.4, 2.8], [-0.4, 1.1]]) p.add(new THREE.ConeGeometry(0.16, h, 5), '#2f7a4c', 0.2, at(x, h / 2, -S - far + 0.4));
  // two portholes in the back wall: brass rings, the light of the sea in them
  for (const x of [-1.4, 1.4]) {
    p.add(new THREE.TorusGeometry(0.38, 0.07, 6, 16), '#c79a4a', 0.15, at(x, 1.9, -S + 0.06));
    rivets(p, x, 1.9, -S + 0.13, 0.38, 10, at);
    p.add(new THREE.CircleGeometry(0.34, 16), '#9ff0ff', 0.9, at(x, 1.9, -S + 0.04));
  }
  // the lantern on a short chain from a beam: its glass glows warm
  p.add(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 4), '#3a2a1c', 0, at(0.6, H - 0.45, 0.2));
  p.add(new THREE.ConeGeometry(0.2, 0.18, 6), '#3a2a1c', 0, at(0.6, H - 0.75, 0.2));
  p.add(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 6), '#ffcf6a', 1, at(0.6, H - 1.0, 0.2));
  p.add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 6), '#3a2a1c', 0, at(0.6, H - 1.19, 0.2));
  // the map pinned to the right wall: parchment, its coasts, the red cross of the treasure
  // between two ribs (they stand every 1.6 m from the back), not under one
  const mapAt = (x: number, y: number) => at(S - 0.04, 1.6 + y, x + 0.5, -Math.PI / 2);
  p.add(new THREE.PlaneGeometry(1.25, 1.0), '#ecd9a4', 0.1, mapAt(0, 0));
  for (const [x, y, w, r] of [[-0.3, 0.2, 0.6, 0.3], [0.25, -0.15, 0.5, -0.5], [-0.15, -0.25, 0.4, 0.1]]) p.add(new THREE.PlaneGeometry(w, 0.03).rotateZ(r), '#8a6a3a', 0, m4.copy(mapAt(x, y)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.005)));
  for (const r of [0.7, -0.7]) p.add(new THREE.PlaneGeometry(0.2, 0.04).rotateZ(r), '#d0453a', 0.3, m4.copy(mapAt(0.35, 0.18)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.008)));
  // barrels with dark hoops
  for (const b of holdOf().barrels) {
    p.add(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 10), '#9a6b3e', 0, at(b.x - HOLD.x, 0.48, b.z - HOLD.z));
    for (const y of [0.2, 0.76]) p.add(new THREE.TorusGeometry(0.43, 0.03, 4, 12).rotateX(Math.PI / 2), '#3d2c1f', 0, at(b.x - HOLD.x, y, b.z - HOLD.z));
  }
  furnish(p, holdOf(), at, S, H);
  return p.geometry();
}

/** Brass rivets round a ring in the back wall: `n` little domes at radius `r` round (x, y), standing out to z. */
function rivets(p: Paint, x: number, y: number, z: number, r: number, n: number, at: (x: number, y: number, z: number, ry?: number) => THREE.Matrix4) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.add(new THREE.SphereGeometry(0.028, 5, 3), '#e2bb63', 0.2, at(x + Math.cos(a) * r, y + Math.sin(a) * r, z));
  }
}

/** The candle's flame over the captain's table (the hold's material lights round it): m over the floor. */
export const CANDLE_UP = 0.98;

/** The things of the room: the captain's table and its candle, the coil of rope, the hammock, the net with its shells. */
function furnish(p: Paint, h: ReturnType<typeof holdOf>, at: (x: number, y: number, z: number, ry?: number) => THREE.Matrix4, S: number, H: number) {
  // the captain's table: its top and four legs, a candle on a dish, an open log, a mug
  const tx = h.table.x - HOLD.x, tz = h.table.z - HOLD.z;
  p.add(new THREE.BoxGeometry(1.2, 0.07, 0.75), '#6e4527', WOOD.beam, at(tx, 0.76, tz));
  for (const [lx, lz] of [[-0.52, -0.3], [0.52, -0.3], [-0.52, 0.3], [0.52, 0.3]]) p.add(new THREE.CylinderGeometry(0.04, 0.05, 0.73, 6), '#5a3a22', WOOD.beam, at(tx + lx, 0.365, tz + lz));
  p.add(new THREE.CylinderGeometry(0.11, 0.12, 0.02, 10), '#c79a4a', 0.1, at(tx - 0.3, 0.81, tz + 0.05));
  p.add(new THREE.CylinderGeometry(0.035, 0.04, 0.16, 8), '#f4ead2', 0.15, at(tx - 0.3, 0.9, tz + 0.05));
  p.add(new THREE.ConeGeometry(0.025, 0.07, 6), '#ffcf5a', 1, at(tx - 0.3, CANDLE_UP + 0.02, tz + 0.05));
  p.add(new THREE.BoxGeometry(0.42, 0.015, 0.3), '#ecd9a4', 0.1, at(tx + 0.15, 0.805, tz - 0.05, 0.15));
  p.add(new THREE.BoxGeometry(0.01, 0.02, 0.3), '#8a6a3a', 0, at(tx + 0.15, 0.81, tz - 0.05, 0.15));
  p.add(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 8), '#8f6a48', 0, at(tx + 0.42, 0.845, tz + 0.2));
  // the coil of rope: rings one over another, a little smaller each, its end loose over the floor
  const rx = h.rope.x - HOLD.x, rz = h.rope.z - HOLD.z;
  [0.5, 0.45, 0.4, 0.33].forEach((r, i) => p.add(new THREE.TorusGeometry(r, 0.06, 5, 16).rotateX(Math.PI / 2), i % 2 ? '#c8a66d' : '#b8945c', 0, at(rx, 0.06 + i * 0.1, rz)));
  p.add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 5).rotateZ(Math.PI / 2), '#b8945c', 0, at(rx + 0.85, 0.05, rz - 0.3, 0.4));
  // the hammock along the left wall between two ribs: a sagging canvas, its ropes to hooks on the ribs
  const hx = -S + 0.75, hz0 = -S + 2.5, hz1 = -S + 5.7, hy = 1.35;
  p.add(new THREE.CylinderGeometry(0.5, 0.5, hz1 - hz0 - 0.5, 10, 1, true, Math.PI * 0.82, Math.PI * 0.36).rotateX(Math.PI / 2).rotateZ(Math.PI), '#cdbf9c', 0.02, at(hx + 0.05, hy + 0.35, (hz0 + hz1) / 2), true);
  // its stripes, and its ends gathered to the ropes
  for (const dz of [-0.6, 0, 0.6]) p.add(new THREE.TorusGeometry(0.5, 0.012, 3, 10, Math.PI * 0.36).rotateZ(-Math.PI / 2 - Math.PI * 0.18).rotateY(Math.PI / 2), '#9b5a3a', 0.02, at(hx + 0.05, hy + 0.35, (hz0 + hz1) / 2 + dz));
  for (const z of [hz0, hz1]) {
    const toward = z < (hz0 + hz1) / 2 ? 1 : -1;
    p.add(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 4).rotateX(toward * 0.9), '#8a6a3a', 0, at(hx, hy + 0.25, z + toward * 0.22));
  }
  // the net hung on the right wall by the door, its knots, the shells caught in it
  // between the two front ribs
  const nz0 = S - 2.85, nz1 = S - 1.6, ny0 = 0.9, ny1 = 2.4, nx = S - 0.06;
  for (let i = 0; i <= 6; i++) {
    const z = nz0 + ((nz1 - nz0) * i) / 6;
    p.add(new THREE.BoxGeometry(0.012, ny1 - ny0, 0.018), '#d8c9a0', 0, at(nx, (ny0 + ny1) / 2 - Math.sin((i / 6) * Math.PI) * 0.08, z));
  }
  for (let j = 0; j <= 5; j++) {
    const y = ny0 + ((ny1 - ny0) * j) / 5;
    p.add(new THREE.BoxGeometry(0.012, 0.018, nz1 - nz0), '#d8c9a0', 0, at(nx, y - (j === 0 ? 0.08 : 0), (nz0 + nz1) / 2));
  }
  for (const [z, y, c] of [[nz0 + 0.25, 1.3, '#f6c9d8'], [nz0 + 0.75, 1.8, '#fff1dc'], [nz0 + 1.0, 1.15, '#f3b48f'], [nz0 + 0.45, 2.1, '#e9d4ff']] as const) {
    p.add(new THREE.ConeGeometry(0.11, 0.05, 7).rotateZ(Math.PI / 2), c, 0.12, at(nx - 0.04, y, z));
  }
  // a starfish caught in its corner
  for (let k = 0; k < 5; k++) p.add(new THREE.BoxGeometry(0.02, 0.15, 0.045).translate(0, 0.075, 0).rotateX((k / 5) * Math.PI * 2), '#f08a4b', 0.15, at(nx - 0.04, 2.15, nz1 - 0.3));
}

export interface SeaHold {
  readonly spots: readonly Spot[];
  /** Whether she is in the hold now. */
  inside(): boolean;
  /** The door of the cabin from outside, and where she stands inside its door. */
  readonly doorOut: THREE.Vector3;
  readonly doorIn: THREE.Vector3;
  update(dt: number, time: number): void;
  /** Takes her into the hold to `to`, facing `facing`, under the fade (a scene's way in: Pantsyr's voyage); false - a move goes on already. `moved` - when she is there. */
  enter(to: { x: number; z: number }, facing: number, moved: () => void): boolean;
}

/**
 * The hold in the scene: `door` - the spot before the cabin's door outside (./index.ts), `facing` - the way the door
 * looks out of the hull, `open` - whether it leads in (Pantsyr's pearl is back).
 */
export function createSeaHold(g: Game, scope: WorldScope, o: { door: THREE.Vector3; facing: number; open: () => boolean }): SeaHold {
  const { scene, hero, cat, ws, camera } = g;
  const h = holdOf();
  // its own material over the painted one (./hold-look.ts): the planks, the warm light, the sea's light by the portholes
  const look = holdLook({
    lamp: new THREE.Vector3(HOLD.x + 0.6, HOLD.y + HOLD_H - 1.0, HOLD.z + 0.2),
    candle: new THREE.Vector3(h.table.x - 0.3, HOLD.y + CANDLE_UP, h.table.z + 0.05),
    sea: new THREE.Vector3(HOLD.x, HOLD.y, HOLD.z - HOLD.half),
    back: HOLD.z - HOLD.half,
  });
  const room = new THREE.Mesh(holdGeometry(), look.material);
  scope.own(() => { room.removeFromParent(); room.geometry.dispose(); look.material.dispose(); });
  room.name = 'sea-hold'; room.castShadow = false; room.receiveShadow = true; room.visible = false;
  scene.add(room);
  for (const b of h.barrels) colliders.push({ x: b.x, z: b.z, r: 0.5 });
  colliders.push({ x: h.table.x, z: h.table.z, r: 0.65 }, { x: h.rope.x, z: h.rope.z, r: 0.55 });
  const doorIn = new THREE.Vector3(h.doorIn.x, HOLD.y, h.doorIn.z);
  const hp = hero.root.position;

  // the short fade to and from white over the change of place, as the first world's room
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s;z-index:30';
  document.body.appendChild(veil);
  scope.own(() => { veil.remove(); });
  let moving = false;
  function moveTo(to: { x: number; z: number }, y: number, facing: number, inside: boolean, camTurn = 0, then?: () => void) {
    if (moving) return false;
    moving = true; g.busy = true;
    veil.style.opacity = '1';
    scope.timeout(() => {
      hp.set(to.x, y, to.z); hero.heading = facing; hero.root.rotation.y = facing;
      cat.root.position.set(to.x + Math.cos(facing) * 0.9, y, to.z - Math.sin(facing) * 0.9);
      const pet = g.pets.follower;
      if (pet) pet.root.position.copy(petPlace(to, facing)).setY(y);
      g.cam.target.set(to.x, y + 1.5, to.z); g.cam.yaw = facing + Math.PI + camTurn;
      g.camOverride = inside ? HOLD_CAM : null;
      veil.style.opacity = '0';
      scope.timeout(() => {
        moving = false; g.busy = false;
        if (inside && ws.flags[HOLD_TOLD] !== true) { ws.flags[HOLD_TOLD] = true; g.persist(); tell(); }
        then?.();
      }, 250);
    }, 300);
    return true;
  }
  /** The cat's word of the hold: after the line that sounds now, not over it. */
  function tell() {
    let waited = 0;
    const tryNow = () => {
      if (!speaking()) { void g.speech.line('sea_hold_in', 'hint', 5000); return; }
      if ((waited += 0.25) < WORD_WAIT) scope.timeout(tryNow, 250);
    };
    tryNow();
  }
  const out = () => ({ x: o.door.x + Math.sin(o.facing) * EXIT_OUT, z: o.door.z + Math.cos(o.facing) * EXIT_OUT });

  // the camera sees the room only while she is in it; its distance there is the room's
  const farOut = camera.far;
  let wasIn = false;
  scope.own(() => { if (wasIn) { camera.far = farOut; camera.updateProjectionMatrix(); if (g.camOverride === HOLD_CAM) g.camOverride = null; } });

  return {
    spots: [
      { pos: o.door, r: 2.6, label: 'sea_hold', on: () => o.open() && !moving, run: () => moveTo(h.doorIn, HOLD.y, Math.PI, true) },
      { pos: doorIn, r: DOOR_IN_R, label: 'sea_out', on: () => !moving, run: () => { const p = out(); moveTo(p, g.groundY(p.x, p.z), o.facing, false, EXIT_CAM_TURN); } },
    ],
    inside: () => inHold(hp.x, hp.z),
    doorOut: o.door, doorIn,
    enter: (to, facing, moved) => moveTo(to, HOLD.y, facing, true, 0, moved),
    update(_dt, time) {
      const inside = inHold(hp.x, hp.z);
      room.visible = inside;
      if (inside) look.tick(time);
      if (inside !== wasIn) {
        wasIn = inside;
        camera.far = inside ? HOLD_FAR : farOut; camera.updateProjectionMatrix();
        // brought in or out not by its doors (the walkthrough's teleport): the camera's distance follows
        if (inside) g.camOverride = HOLD_CAM; else if (g.camOverride === HOLD_CAM) g.camOverride = null;
      }
    },
  };
}
