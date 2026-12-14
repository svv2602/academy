/**
 * The room inside the house of her family on «Моя галявина» (the customer 2026-12-14: «может комнату дать еще одной
 * сессии?»): one room, entered by the house's door, left by its own. A table, a shelf, a windowsill and a chest stand
 * with nothing of a gift on them yet - one place, one thing (GIFT_PLACES) - and mum or dad stand in it at times
 * (PARENT_PLACES). The room is far past the meadow (FAMILY_ROOM), one mesh of vertex colours, shown only with her in
 * it; inside the camera sees ROOM_FAR m at most. No ceiling: the camera behind her sees through a wall it stands
 * behind, so the door's wall holds the door alone, and what hangs on the back wall is a mesh of its own, hidden while
 * the camera is behind that wall.
 */
import * as THREE from 'three';
import { PALETTE } from '../../core/style';
import type { Game } from '../../game/context';
import { petPlace } from '../../game/pets';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { buildSeasonPack, placeAt as at, seasonPart as part } from '../../game/season-things';

/** The room's middle and half its side, m: past the ground of the meadow (./look.ts GROUND_R), its floor at y. */
export const FAMILY_ROOM = { x: 0, z: -150, half: 3.5, y: 0 } as const;
/** m: the walls' height, the camera's distance behind her inside, how far the camera sees inside. */
export const ROOM_H = 3.2, ROOM_CAM = 4, ROOM_FAR = 22;
/** m from the front wall to where she stands inside the door, and the reach of its spot. */
export const DOOR_IN = 1, DOOR_IN_R = 1.5;
/** m round the room where the ground is its floor: the camera behind her inside stands on it. */
const UNDER = 6;
/** What is seen over the walls: a warm dark, as of the rest of the house. */
const BEYOND = '#6b4a42';

const local = (x: number, z: number) => ({ x: FAMILY_ROOM.x + x, z: FAMILY_ROOM.z + z });

/** Where a gift of a later step stands, one thing a place: x, z and the height of the surface it stands on, m. */
export const GIFT_PLACES = {
  table: { ...local(-1.1, -0.9), y: 0.78 },
  shelf: { ...local(1.35, -3.35), y: 1.6 },
  sill: { ...local(-1.1, -3.33), y: 1.08 },
  chest: { ...local(2.9, -1.3), y: 0.72 },
} as const;
/** Where mum and dad stand at times, and the way they look (towards the door): mum by the table, dad by the shelf. */
export const PARENT_PLACES = {
  mom: { ...local(-2.45, -1.05), facing: 0.55 },
  dad: { ...local(1.3, -2.45), facing: -0.3 },
} as const;
/** Where she stands inside its door. */
export const DOOR_SPOT = local(0, FAMILY_ROOM.half - DOOR_IN);
/** The round obstacles of the furniture: x, z, radius. */
export const ROOM_BLOCKS: readonly { x: number; z: number; r: number }[] = [
  { ...local(-1.1, -0.9), r: 0.75 }, { ...local(2.95, -1.65), r: 0.45 }, { ...local(2.95, -0.95), r: 0.45 }, { ...local(-3.15, -2.9), r: 0.5 }, { ...local(-3.2, 1.2), r: 0.4 },
];

/** Is (x, z) in the room, its walls and a margin round them. */
export const inFamilyRoom = (x: number, z: number) => Math.abs(x - FAMILY_ROOM.x) < FAMILY_ROOM.half + 2 && Math.abs(z - FAMILY_ROOM.z) < FAMILY_ROOM.half + 2;
/** Is the ground at (x, z) the room's floor, not the meadow's hills. */
export const underFamilyRoom = (x: number, z: number) => Math.abs(x - FAMILY_ROOM.x) < FAMILY_ROOM.half + UNDER && Math.abs(z - FAMILY_ROOM.z) < FAMILY_ROOM.half + UNDER;

/** Keeps a walker of `radius` inside the walls and off the furniture. */
export function resolveInRoom(p: { x: number; z: number }, radius: number) {
  for (const c of ROOM_BLOCKS) {
    const dx = p.x - c.x, dz = p.z - c.z, min = c.r + radius, d = Math.hypot(dx, dz);
    if (d < min && d > 1e-3) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
  }
  const m = FAMILY_ROOM.half - radius;
  p.x = Math.min(FAMILY_ROOM.x + m, Math.max(FAMILY_ROOM.x - m, p.x)); p.z = Math.min(FAMILY_ROOM.z + m, Math.max(FAMILY_ROOM.z - m, p.z));
}

/** Cream, not white: lit white blurs in the bloom at the best quality. */
const CLOTH = '#e6d3bd';
const WALL = '#ffe9c9', WALL_SIDE = '#fbdfbd', PLANK = '#c99a6e', PLANK_SEAM = '#a97d55', GLASS = '#bfe4ff', RUG = '#e98a8f', BRICK = '#c4745a', FIRE = '#ffae3c';

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** The parts of the room in its own frame (its middle, its floor at 0): the door's wall at +z. */
export function roomParts(): { room: THREE.BufferGeometry[]; back: THREE.BufferGeometry[] } {
  const out: THREE.BufferGeometry[] = [], back: THREE.BufferGeometry[] = [], S = FAMILY_ROOM.half, H = ROOM_H;
  const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, ry = 0, rx = 0) => out.push(part(g, color, at(x, y, z, ry, 1, 1, 1, rx)));
  const flat = (w: number, h: number) => new THREE.PlaneGeometry(w, h);
  // what hangs on the back wall: hidden while the camera looks through that wall
  const hang = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => back.push(part(g, color, at(x, y, z)));

  // the floor of planks, their seams along the room
  add(flat(S * 2, S * 2).rotateX(-Math.PI / 2), PLANK, 0, 0, 0);
  for (let x = -S + 0.5; x < S; x += 0.5) add(box(0.025, 0.008, S * 2), PLANK_SEAM, x, 0.004, 0);
  // the walls turned in, each with its skirting and its beam, flat on the wall (one-sided as the wall)
  for (let side = 0; side < 4; side++) {
    const ry = side * Math.PI / 2, on = (g: THREE.BufferGeometry, color: string, x: number, y: number, off: number) =>
      out.push(part(g.translate(x, y, -S + off).rotateY(ry), color, at(0, 0, 0)));
    on(flat(S * 2, H), side % 2 ? WALL_SIDE : WALL, 0, H / 2, 0);
    on(flat(S * 2, 0.22), PALETTE.woodDark, 0, 0.11, 0.012);
    on(flat(S * 2, 0.18), PALETTE.woodDark, 0, H - 0.09, 0.012);
    on(flat(0.16, H), PALETTE.wood, -S + 0.08, H / 2, 0.016);
    on(flat(0.16, H), PALETTE.wood, S - 0.08, H / 2, 0.016);
  }
  // the door inside the front wall and the mat before it
  add(flat(1.2, 2.2).rotateY(Math.PI), PALETTE.woodDark, 0, 1.1, S - 0.02);
  add(flat(0.98, 2.04).rotateY(Math.PI), PALETTE.door, 0, 1.03, S - 0.03);
  add(new THREE.CircleGeometry(0.06, 10).rotateY(Math.PI), PALETTE.gold, -0.32, 1.02, S - 0.04);
  add(new THREE.CircleGeometry(0.2, 16).rotateY(Math.PI), GLASS, 0, 1.62, S - 0.04);
  add(flat(1.1, 0.6).rotateX(-Math.PI / 2), PALETTE.moss, 0, 0.012, S - 0.42);

  // the window of the back wall, its curtains on a rod, and its sill (a place of a gift)
  const w = GIFT_PLACES.sill.x - FAMILY_ROOM.x;
  hang(flat(1.56, 1.3), PALETTE.woodDark, w, 1.75, -S + 0.02);
  hang(flat(1.38, 1.14), GLASS, w, 1.75, -S + 0.028);
  hang(new THREE.CircleGeometry(0.16, 14), PALETTE.gold, w + 0.38, 2.08, -S + 0.034);
  hang(new THREE.CircleGeometry(0.42, 12, 0, Math.PI), PALETTE.moss, w - 0.25, 1.18, -S + 0.036);
  hang(box(0.05, 1.16, 0.03), PALETTE.woodDark, w, 1.75, -S + 0.045);
  hang(box(1.4, 0.05, 0.03), PALETTE.woodDark, w, 1.75, -S + 0.045);
  hang(new THREE.CylinderGeometry(0.02, 0.02, 2.1, 6).rotateZ(Math.PI / 2), PALETTE.woodDark, w, 2.52, -S + 0.1);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) hang(new THREE.CylinderGeometry(0.06, 0.085, 1.36, 7), k % 2 ? PALETTE.petal : PALETTE.rose, w + s * (0.76 + k * 0.11), 1.82, -S + 0.11);
  }
  hang(box(1.56, 0.08, 0.34), PALETTE.wood, w, GIFT_PLACES.sill.y - 0.04, -S + 0.17);

  // the shelf of the back wall with its two brackets (a place of a gift), a picture of a heart over it
  const h = GIFT_PLACES.shelf.x - FAMILY_ROOM.x;
  hang(box(1.35, 0.07, 0.3), PALETTE.wood, h, GIFT_PLACES.shelf.y - 0.035, -S + 0.15);
  for (const s of [-1, 1]) hang(box(0.07, 0.2, 0.2), PALETTE.woodDark, h + s * 0.52, GIFT_PLACES.shelf.y - 0.16, -S + 0.1);
  hang(flat(0.62, 0.5), PALETTE.woodDark, h, 2.35, -S + 0.02);
  hang(flat(0.5, 0.38), CLOTH, h, 2.35, -S + 0.028);
  for (const s of [-1, 1]) hang(new THREE.CircleGeometry(0.07, 12), PALETTE.rose, h + s * 0.055, 2.385, -S + 0.036);
  hang(new THREE.CircleGeometry(0.112, 3, -Math.PI / 2), PALETTE.rose, h, 2.325, -S + 0.037);

  // the table with its cloth (a place of a gift) and two chairs, on a round rug
  const t = { x: GIFT_PLACES.table.x - FAMILY_ROOM.x, z: GIFT_PLACES.table.z - FAMILY_ROOM.z };
  add(new THREE.CircleGeometry(1.6, 28).rotateX(-Math.PI / 2), RUG, t.x + 0.3, 0.012, t.z + 0.2);
  add(new THREE.RingGeometry(1.15, 1.3, 28).rotateX(-Math.PI / 2), CLOTH, t.x + 0.3, 0.014, t.z + 0.2);
  add(new THREE.CylinderGeometry(0.68, 0.68, 0.07, 20), PALETTE.wood, t.x, 0.71, t.z);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.014, 20), CLOTH, t.x, 0.753, t.z);
  add(new THREE.CylinderGeometry(0.08, 0.11, 0.66, 8), PALETTE.woodDark, t.x, 0.34, t.z);
  add(new THREE.CylinderGeometry(0.34, 0.38, 0.06, 12), PALETTE.woodDark, t.x, 0.03, t.z);
  const chair = (x: number, z: number, ry: number) => {
    const n = { x: Math.sin(ry), z: Math.cos(ry) }, side = { x: Math.cos(ry), z: -Math.sin(ry) };
    add(box(0.46, 0.06, 0.46), PALETTE.wood, x, 0.45, z, ry);
    add(box(0.38, 0.05, 0.38), PALETTE.lilac, x, 0.5, z, ry);
    for (const a of [-1, 1]) for (const b of [-1, 1]) add(box(0.06, 0.44, 0.06), PALETTE.woodDark, x + side.x * a * 0.19 + n.x * b * 0.19, 0.22, z + side.z * a * 0.19 + n.z * b * 0.19, ry);
    for (const a of [-1, 1]) add(box(0.06, 0.56, 0.06), PALETTE.woodDark, x + side.x * a * 0.19 - n.x * 0.2, 0.74, z + side.z * a * 0.19 - n.z * 0.2, ry);
    add(box(0.46, 0.18, 0.05), PALETTE.wood, x - n.x * 0.2, 0.93, z - n.z * 0.2, ry);
  };
  chair(t.x + 1, t.z + 0.05, -Math.PI / 2);
  chair(t.x + 0.05, t.z - 0.95, 0);

  // the chest by the right wall with its bands and its lock (a place of a gift: all she gave is kept in it, later)
  const c = { x: GIFT_PLACES.chest.x - FAMILY_ROOM.x, z: GIFT_PLACES.chest.z - FAMILY_ROOM.z };
  add(box(0.72, 0.5, 1.2), PALETTE.wood, c.x, 0.3, c.z);
  add(box(0.78, 0.14, 1.26), PALETTE.woodDark, c.x, GIFT_PLACES.chest.y - 0.07, c.z);
  for (const s of [-1, 1]) add(box(0.75, 0.52, 0.09), PALETTE.ink, c.x, 0.31, c.z + s * 0.4);
  add(box(0.03, 0.16, 0.16), PALETTE.gold, c.x - 0.375, 0.48, c.z);
  for (const s of [-1, 1]) for (const k of [-1, 1]) add(box(0.09, 0.05, 0.09), PALETTE.woodDark, c.x + s * 0.3, 0.025, c.z + k * 0.52);

  // the fireplace in the back corner on the left, its fire, and the chimney up the wall
  const f = { x: -S + 0.45, z: -S + 0.6 };
  add(box(0.8, 1.1, 1.0), BRICK, f.x, 0.55, f.z);
  add(box(0.95, 0.12, 1.14), PALETTE.stone, f.x + 0.04, 1.16, f.z);
  add(box(0.04, 0.62, 0.6), PALETTE.ink, f.x + 0.4, 0.36, f.z);
  for (const [dz, r, tall, col] of [[-0.14, 0.09, 0.28, FIRE], [0.03, 0.12, 0.42, PALETTE.gold], [0.17, 0.08, 0.24, FIRE]] as const) add(new THREE.ConeGeometry(r, tall, 6), col, f.x + 0.42, 0.1 + tall / 2, f.z + dz);
  hang(box(0.45, H - 1.2, 0.6), BRICK, f.x - 0.14, 1.2 + (H - 1.2) / 2, f.z);

  // a pot with a plant by the left wall
  add(new THREE.CylinderGeometry(0.26, 0.19, 0.42, 10), BRICK, -3.2, 0.21, 1.2);
  for (const [dx, y, dz, r] of [[0, 0.72, 0, 0.3], [0.14, 0.95, 0.06, 0.2], [-0.1, 0.98, -0.1, 0.17]] as const) add(new THREE.IcosahedronGeometry(r, 0), PALETTE.leaf, -3.2 + dx, y, 1.2 + dz);
  return { room: out, back };
}

export interface FamilyRoom {
  readonly spots: readonly Spot[];
  /** Whether she is in the room now. */
  inside(): boolean;
  update(): void;
}

/**
 * The room in the scene. `door` - the spot before the house's door outside; `out` - where she stands as she comes back
 * out of it and the way she looks.
 */
export function createFamilyRoom(g: Game, scope: WorldScope, o: { door: { x: number; z: number }; out: { x: number; z: number; facing: number } }): FamilyRoom {
  const { scene, hero, cat, camera } = g;
  const parts = roomParts();
  const room = buildSeasonPack(scene, parts.room, 'family-room'), back = buildSeasonPack(scene, parts.back, 'family-room-back');
  for (const m of [room, back]) {
    m.position.set(FAMILY_ROOM.x, FAMILY_ROOM.y, FAMILY_ROOM.z);
    m.visible = false;
    scope.own(() => { scene.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
  }
  const hp = hero.root.position;

  // the short fade to and from white over the change of place, as the other rooms of the game
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s;z-index:30';
  document.body.appendChild(veil);
  scope.own(() => { veil.remove(); });
  let moving = false;
  function moveTo(to: { x: number; z: number }, facing: number, inside: boolean) {
    if (moving) return;
    moving = true; g.busy = true;
    veil.style.opacity = '1';
    scope.timeout(() => {
      const y = inside ? FAMILY_ROOM.y : g.groundY(to.x, to.z);
      hp.set(to.x, y, to.z); hero.heading = facing; hero.root.rotation.y = facing;
      cat.root.position.set(to.x + Math.cos(facing) * 0.9, y, to.z - Math.sin(facing) * 0.9);
      const pet = g.pets.follower;
      if (pet) pet.root.position.copy(petPlace(to, facing)).setY(y);
      g.cam.target.set(to.x, y + 1.5, to.z); g.cam.yaw = facing + Math.PI;
      g.camOverride = inside ? ROOM_CAM : null;
      veil.style.opacity = '0';
      scope.timeout(() => { moving = false; g.busy = false; }, 250);
    }, 300);
  }

  // the camera sees the room only while she is in it, and over its walls the dark of the house, not the sky
  const farOut = camera.far, behind = scene.background, beyond = new THREE.Color(BEYOND);
  let wasIn = false;
  const show = (inside: boolean) => {
    wasIn = inside;
    room.visible = inside;
    camera.far = inside ? ROOM_FAR : farOut; camera.updateProjectionMatrix();
    scene.background = inside ? beyond : behind;
  };
  scope.own(() => { if (wasIn) { show(false); if (g.camOverride === ROOM_CAM) g.camOverride = null; } });

  const door = new THREE.Vector3(o.door.x, g.groundY(o.door.x, o.door.z), o.door.z);
  const doorIn = new THREE.Vector3(DOOR_SPOT.x, FAMILY_ROOM.y, DOOR_SPOT.z);
  return {
    spots: [
      { pos: door, r: 1.3, label: 'glade_enter', on: () => !moving, run: () => moveTo(DOOR_SPOT, Math.PI, true) },
      { pos: doorIn, r: DOOR_IN_R, label: 'glade_leave', on: () => !moving, run: () => moveTo(o.out, o.out.facing, false) },
    ],
    inside: () => inFamilyRoom(hp.x, hp.z),
    update() {
      const inside = inFamilyRoom(hp.x, hp.z);
      back.visible = inside && camera.position.z > FAMILY_ROOM.z - FAMILY_ROOM.half + 0.1;
      if (inside === wasIn) return;
      show(inside);
      // brought in or out not by its doors (the walkthrough's teleport): the camera's distance follows
      if (inside) g.camOverride = ROOM_CAM; else if (g.camOverride === ROOM_CAM) g.camOverride = null;
    },
  };
}
