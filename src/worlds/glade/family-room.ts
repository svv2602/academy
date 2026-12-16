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
import { clearLater } from '../../core/voice';
import type { Game } from '../../game/context';
import { HOME_START } from '../../game/home-start';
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
  chest: { ...local(2.9, 1.3), y: 0.72 },
} as const;
/**
 * Where mum and dad are at times, and the way they look: standing by the table (mom) and by the shelf (dad); sitting in
 * the armchair by the fire (its seat at SEAT_HEIGHT of ./parents.ts, the figure on the floor under it - where dad reads
 * his book, later); standing at the kitchen counter (where mum's cup is, later).
 */
export const PARENT_PLACES = {
  mom: { ...local(0.35, -2.1), facing: -0.2 },
  dad: { ...local(1.75, -2.55), facing: -0.35 },
  // at supper, on the two chairs of the table (seats at SEAT_HEIGHT)
  tableMom: { ...local(-1.05, -1.85), facing: 0 },
  tableDad: { ...local(-0.1, -0.85), facing: -Math.PI / 2 },
  armchair: { ...local(-2.35, -1.7), facing: 0.75 },
  kitchen: { ...local(2.3, -1.05), facing: Math.PI / 2 },
} as const;
/** rad the camera stands aside of the way she faces when she comes out of the house. */
export const OUT_ASIDE = 0.55;
/** m the camera stands from her in the first frame outside: wide on a tall screen (the whole house across it), close on a low one (a phone lying: she is not small). */
export const outDist = (aspect: number, heightPx: number): number => (aspect < 1 ? 9.5 : heightPx < 500 ? 5 : 8);
/** m (x, z) a parent steps from the armchair to stand and speak: out into the room, clear of its seat, the table and the lamp (the figure stands on the floor, the chair is round it). */
export const ARMCHAIR_STEP = { x: 0, z: 1 } as const;
/** The worlds whose pictures hang in the room once passed (the customer 2026-12-14: «картины - ок»), in the places' order. */
export const WORLD_PICTURES = ['fairy', 'forest', 'sea', 'sweet', 'sky'] as const;
export type WorldPicture = (typeof WORLD_PICTURES)[number];
/**
 * The walls' places of those pictures: x, z on the wall, the height of their middle y, `ry` - the way they face into
 * the room. Each WORLD_PICTURE wide and high with its frame; a place is bare wall until its world is passed.
 */
export const WORLD_PICTURE = { w: 0.8, h: 0.6 } as const;
export const WORLD_PICTURE_PLACES = [
  { ...local(-3.5, 0), y: 2.15, ry: Math.PI / 2 },
  { ...local(-3.5, 2.1), y: 2.15, ry: Math.PI / 2 },
  { ...local(3.5, 0.15), y: 2.15, ry: -Math.PI / 2 },
  { ...local(-2.1, 3.5), y: 2, ry: Math.PI },
  { ...local(2.8, -3.5), y: 2.15, ry: 0 },
] as const;
/** Where she stands inside its door (the launch's point of a day that begins at home, src/game/home-start.ts). */
export const DOOR_SPOT = { x: HOME_START[0], z: HOME_START[1] };
/** Is she by the door inside: where «Вийти» shows, and what else is offered there. */
export const atRoomDoor = (x: number, z: number) => Math.hypot(x - DOOR_SPOT.x, z - DOOR_SPOT.z) <= DOOR_IN_R;
/** The round obstacles of the furniture: x, z, radius. */
export const ROOM_BLOCKS: readonly { x: number; z: number; r: number }[] = [
  { ...local(-1.1, -0.9), r: 0.75 }, { ...local(2.95, 0.95), r: 0.45 }, { ...local(2.95, 1.65), r: 0.45 }, { ...local(-3.15, -2.9), r: 0.5 }, { ...local(-3.2, 1.2), r: 0.4 },
  // the armchair, the floor lamp, the kitchen counter in two circles
  { ...local(-2.35, -1.7), r: 0.55 }, { ...local(-3.15, -0.8), r: 0.3 }, { ...local(3.15, -1.85), r: 0.45 }, { ...local(3.15, -1.1), r: 0.45 },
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

const CHAIR = '#7d9ecb', CHAIR_SEAT = '#a3c0e6', CUPBOARD = '#8fbf9f', CUPBOARD_DOOR = '#a8d3b4', KETTLE = '#e0685c', TILE = '#9fcbd8', SEA = '#4f9fd0', SHADE = '#ffd98a';
const PICTURE_SKY: Record<WorldPicture, string> = { fairy: '#f4c6e2', forest: '#33486b', sea: '#4f9fd0', sweet: '#ffc9da', sky: GLASS };
/** The floor lamp: where its shade is, in the room's frame. */
const LAMP = { x: -3.15, y: 1.6, z: -0.8 };
/** The warm light painted into the colours (no light of its own, WORLD-09): from the lamp and from the fire. */
const GLOWS = [{ x: -2.9, y: 1.4, z: -0.8, r: 3.6, k: 0.3 }, { x: -2.7, y: 0.5, z: -2.9, r: 3, k: 0.34 }];

/** Warms the vertex colours of the parts: the whole room a little, more near the lamp and the fire. */
function warm(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  for (const g of parts) {
    const p = g.getAttribute('position'), c = g.getAttribute('color');
    for (let i = 0; i < p.count; i++) {
      let k = 0;
      for (const l of GLOWS) k += l.k * Math.max(0, 1 - Math.hypot(p.getX(i) - l.x, p.getY(i) - l.y, p.getZ(i) - l.z) / l.r);
      c.setXYZ(i, c.getX(i) * (1 + k), c.getY(i) * (0.97 + k * 0.62), c.getZ(i) * (0.9 + k * 0.15));
    }
  }
  return parts;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** The parts of the room in its own frame (its middle, its floor at 0): the door's wall at +z. */
export function roomParts(done: readonly WorldPicture[] = []): { room: THREE.BufferGeometry[]; back: THREE.BufferGeometry[] } {
  const out: THREE.BufferGeometry[] = [], back: THREE.BufferGeometry[] = [], S = FAMILY_ROOM.half, H = ROOM_H;
  const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, ry = 0, rx = 0) => out.push(part(g, color, at(x, y, z, ry, 1, 1, 1, rx)));
  const flat = (w: number, h: number) => new THREE.PlaneGeometry(w, h);
  // what hangs on the back wall: hidden while the camera looks through that wall
  const hang = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => back.push(part(g, color, at(x, y, z)));

  // the floor of planks, their seams along the room
  add(new THREE.PlaneGeometry(S * 2, S * 2, 14, 14).rotateX(-Math.PI / 2), PLANK, 0, 0, 0);
  for (let x = -S + 0.5; x < S; x += 0.5) add(new THREE.BoxGeometry(0.025, 0.008, S * 2, 1, 1, 14), PLANK_SEAM, x, 0.004, 0);
  // the walls turned in, each with its skirting and its beam, flat on the wall (one-sided as the wall)
  for (let side = 0; side < 4; side++) {
    const ry = side * Math.PI / 2, on = (g: THREE.BufferGeometry, color: string, x: number, y: number, off: number) =>
      out.push(part(g.translate(x, y, -S + off).rotateY(ry), color, at(0, 0, 0)));
    on(new THREE.PlaneGeometry(S * 2, H, 14, 7), side % 2 ? WALL_SIDE : WALL, 0, H / 2, 0);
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
    add(box(0.46, 0.06, 0.46), PALETTE.wood, x, 0.35, z, ry);
    add(box(0.38, 0.03, 0.38), PALETTE.lilac, x, 0.395, z, ry);
    for (const a of [-1, 1]) for (const b of [-1, 1]) add(box(0.06, 0.34, 0.06), PALETTE.woodDark, x + side.x * a * 0.19 + n.x * b * 0.19, 0.17, z + side.z * a * 0.19 + n.z * b * 0.19, ry);
    for (const a of [-1, 1]) add(box(0.06, 0.6, 0.06), PALETTE.woodDark, x + side.x * a * 0.19 - n.x * 0.2, 0.72, z + side.z * a * 0.19 - n.z * 0.2, ry);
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
  // the armchair by the fire, turned to the room: its seat where a parent sits, its back and arms round it
  {
    const p = { x: PARENT_PLACES.armchair.x - FAMILY_ROOM.x, z: PARENT_PLACES.armchair.z - FAMILY_ROOM.z }, ry = PARENT_PLACES.armchair.facing;
    const n = { x: Math.sin(ry), z: Math.cos(ry) }, side = { x: Math.cos(ry), z: -Math.sin(ry) };
    const piece = (w: number, h: number, d: number, col: string, across: number, y: number, ahead: number) =>
      add(box(w, h, d), col, p.x + side.x * across + n.x * ahead, y, p.z + side.z * across + n.z * ahead, ry);
    // shallow: its seat ends where the knees of the one in it bend (./parents.ts SIT_BACK), so the shins hang before it
    piece(0.74, 0.26, 0.6, CHAIR, 0, 0.21, -0.1);
    piece(0.6, 0.09, 0.44, CHAIR_SEAT, 0, 0.37, 0);
    piece(0.8, 0.8, 0.18, CHAIR, 0, 0.75, -0.31);
    for (const a of [-1, 1]) { piece(0.16, 0.3, 0.6, CHAIR, a * 0.39, 0.51, -0.1); piece(0.19, 0.07, 0.62, CHAIR_SEAT, a * 0.39, 0.695, -0.09); }
    for (const a of [-1, 1]) for (const z of [-0.36, 0.15]) piece(0.08, 0.09, 0.08, PALETTE.woodDark, a * 0.3, 0.045, z);
    add(new THREE.CircleGeometry(0.75, 20).rotateX(-Math.PI / 2), CLOTH, p.x + n.x * 0.55, 0.01, p.z + n.z * 0.55);
  }

  // the floor lamp between the armchair and the left wall: its shade brighter than paint (the warm light's source)
  add(new THREE.CylinderGeometry(0.2, 0.24, 0.05, 12), PALETTE.woodDark, LAMP.x, 0.025, LAMP.z);
  add(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 6), PALETTE.woodDark, LAMP.x, 0.75, LAMP.z);
  add(new THREE.CylinderGeometry(0.17, 0.31, 0.34, 14, 1, true), SHADE, LAMP.x, LAMP.y, LAMP.z);
  add(new THREE.CircleGeometry(0.17, 14).rotateX(-Math.PI / 2), SHADE, LAMP.x, LAMP.y + 0.17, LAMP.z);

  // the kitchen corner along the right wall: a counter with its doors, a stove of two rings, the kettle
  const k = { x: S - 0.34, z: -1.45 };
  add(box(0.6, 0.82, 1.6), CUPBOARD, k.x, 0.41, k.z);
  add(box(0.68, 0.07, 1.68), PALETTE.wood, k.x, 0.855, k.z);
  for (const dz of [-0.4, 0.4]) {
    add(box(0.02, 0.6, 0.7), CUPBOARD_DOOR, k.x - 0.305, 0.42, k.z + dz);
    add(box(0.03, 0.05, 0.14), PALETTE.gold, k.x - 0.32, 0.58, k.z + dz);
  }
  add(box(0.5, 0.02, 0.62), PALETTE.stone, k.x, 0.9, k.z + 0.4);
  for (const dz of [0.24, 0.56]) add(new THREE.CylinderGeometry(0.12, 0.12, 0.015, 14), PALETTE.ink, k.x, 0.915, k.z + dz);
  const kz = k.z + 0.24;
  add(new THREE.SphereGeometry(0.16, 12, 8).scale(1, 0.85, 1), KETTLE, k.x, 1.05, kz);
  add(new THREE.CylinderGeometry(0.022, 0.04, 0.22, 6).rotateX(-0.9), KETTLE, k.x, 1.08, kz - 0.17);
  add(new THREE.TorusGeometry(0.11, 0.018, 6, 12, Math.PI).rotateY(Math.PI / 2), PALETTE.woodDark, k.x, 1.15, kz);
  add(new THREE.SphereGeometry(0.03, 6, 4), PALETTE.gold, k.x, 1.19, kz);
  // tiles over the counter and two plates on the wall, flat to it
  const RIGHT = 3, LEFT = 1, FRONT = 2;
  /** A flat shape on a wall: `along` it (seen from inside, to the right), y high, `off` m out of the wall. */
  const onWall = (side: number, g: THREE.BufferGeometry, color: string, along: number, y: number, off: number) =>
    out.push(part(g.translate(along, y, -S + off).rotateY(side * Math.PI / 2), color, at(0, 0, 0)));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) onWall(RIGHT, flat(0.25, 0.2), (i + j) % 2 ? CLOTH : TILE, k.z - 0.65 + i * 0.26, 1.02 + j * 0.21, 0.018);
  for (const dz of [-0.28, 0.28]) {
    onWall(RIGHT, new THREE.CircleGeometry(0.19, 16), CLOTH, k.z + dz, 1.72, 0.02);
    onWall(RIGHT, new THREE.RingGeometry(0.11, 0.14, 16), KETTLE, k.z + dz, 1.72, 0.024);
  }

  // the pictures in their frames, painted of flat shapes: at least one a wall (the heart on the back wall is above)
  const frame = (side: number, along: number, y: number, w: number, h: number, sky: string) => {
    onWall(side, flat(w + 0.14, h + 0.14), PALETTE.woodDark, along, y, 0.018);
    onWall(side, flat(w + 0.05, h + 0.05), PALETTE.gold, along, y, 0.022);
    onWall(side, flat(w, h), sky, along, y, 0.026);
  };
  /** A hill, the sun and a tree. */
  const landscape = (side: number, along: number, y: number) => {
    frame(side, along, y, 0.9, 0.64, GLASS);
    onWall(side, new THREE.CircleGeometry(0.1, 14), PALETTE.gold, along + 0.26, y + 0.16, 0.03);
    onWall(side, new THREE.CircleGeometry(0.3, 14, 0, Math.PI), PALETTE.moss, along - 0.14, y - 0.32, 0.032);
    onWall(side, new THREE.CircleGeometry(0.22, 14, 0, Math.PI), PALETTE.leaf, along + 0.22, y - 0.32, 0.034);
    onWall(side, flat(0.04, 0.2), PALETTE.woodDark, along - 0.2, y + 0.03, 0.036);
    onWall(side, new THREE.CircleGeometry(0.12, 10), PALETTE.leaf, along - 0.2, y + 0.16, 0.038);
  };
  /** Three flowers in a vase. */
  const flowers = (side: number, along: number, y: number) => {
    frame(side, along, y, 0.62, 0.8, CLOTH);
    onWall(side, flat(0.2, 0.22), KETTLE, along, y - 0.27, 0.03);
    for (const [dx, dy, col] of [[-0.15, 0.1, PALETTE.rose], [0.02, 0.24, PALETTE.lilac], [0.16, 0.06, PALETTE.gold]] as const) {
      onWall(side, flat(0.02, dy + 0.18).rotateZ(-dx * 1.2), PALETTE.leaf, along + dx / 2, y - 0.16 + (dy + 0.18) / 2, 0.032);
      onWall(side, new THREE.CircleGeometry(0.09, 7), col, along + dx, y + dy, 0.036);
      onWall(side, new THREE.CircleGeometry(0.035, 8), col === PALETTE.gold ? PALETTE.rose : PALETTE.gold, along + dx, y + dy, 0.04);
    }
  };
  /** A little boat on the sea. */
  const boat = (side: number, along: number, y: number) => {
    frame(side, along, y, 0.8, 0.56, GLASS);
    onWall(side, flat(0.8, 0.2), SEA, along, y - 0.18, 0.03);
    onWall(side, new THREE.CircleGeometry(0.19, 12, Math.PI, Math.PI), PALETTE.woodDark, along, y - 0.07, 0.034);
    onWall(side, new THREE.CircleGeometry(0.2, 3, Math.PI / 2), CLOTH, along + 0.02, y + 0.07, 0.036);
    onWall(side, new THREE.CircleGeometry(0.09, 12), PALETTE.gold, along - 0.24, y + 0.15, 0.032);
  };
  // along a wall, seen from inside: the back wall's is x, the left's -z, the front's -x, the right's z
  flowers(LEFT, -1.05, 2.05);     // z = 1.05, over the plant
  boat(RIGHT, 1.3, 1.9);          // over the chest
  landscape(FRONT, -2.05, 1.75);  // x = 2.05, right of the door from inside
  // the pictures of the worlds passed, each at its own place (WORLD_PICTURE_PLACES)
  const [w2, h2] = [WORLD_PICTURE.w - 0.14, WORLD_PICTURE.h - 0.14];
  WORLD_PICTURES.forEach((world, i) => {
    if (!done.includes(world)) return;
    const place = WORLD_PICTURE_PLACES[i];
    const side = ((Math.round(place.ry / (Math.PI / 2)) % 4) + 4) % 4;
    const [x, z] = [place.x - FAMILY_ROOM.x, place.z - FAMILY_ROOM.z];
    const along = [x, -z, -x, z][side];
    frame(side, along, place.y, w2, h2, PICTURE_SKY[world]);
    // a shape on the canvas: dx right, dy up from its middle, one layer over another
    let layer = 0.028;
    const paint = (g: THREE.BufferGeometry, color: string, dx: number, dy: number) => onWall(side, g, color, along + dx, place.y + dy, layer += 0.001);
    const triangle = (r: number) => new THREE.CircleGeometry(r, 3, Math.PI / 2);
    const disc = (r: number) => new THREE.CircleGeometry(r, 12);
    const dome = (r: number) => new THREE.CircleGeometry(r, 14, 0, Math.PI);
    if (world === 'fairy') {
      // the castle and its crystal
      paint(dome(0.24), PALETTE.moss, -0.1, -0.23);
      for (const [dx, tall] of [[-0.14, 0.2], [0, 0.28], [0.14, 0.2]] as const) {
        paint(flat(0.1, tall), PALETTE.plaster, dx, -0.16 + tall / 2);
        paint(triangle(0.085), PALETTE.lilac, dx, -0.16 + tall + 0.04);
      }
      paint(flat(0.05, 0.08), PALETTE.door, 0, -0.12);
      paint(new THREE.CircleGeometry(0.055, 4), PALETTE.sky, 0.24, 0.13);
    } else if (world === 'forest') {
      paint(flat(w2, 0.1), '#2f6b46', 0, -0.18);
      paint(disc(0.06), '#fff1b0', 0.22, 0.13);
      for (const [dx, r] of [[-0.2, 0.13], [-0.03, 0.17], [0.15, 0.11]] as const) {
        paint(flat(0.03, 0.08), PALETTE.woodDark, dx, -0.14);
        paint(triangle(r), '#3f8f5a', dx, -0.09 + r / 2);
        paint(triangle(r * 0.75), '#55a86a', dx, -0.03 + r / 2);
      }
      paint(flat(0.025, 0.06), CLOTH, 0.26, -0.15);
      paint(dome(0.05), PALETTE.rose, 0.26, -0.12);
    } else if (world === 'sea') {
      paint(flat(w2, 0.1), '#e8cf95', 0, -0.18);
      for (const dx of [-0.24, -0.08, 0.08, 0.24]) paint(dome(0.08), '#8fd0e8', dx, 0.14);
      paint(disc(0.09).scale(1.35, 1, 1), '#ff9a52', -0.05, 0);
      paint(new THREE.CircleGeometry(0.08, 3, 0), '#ff9a52', 0.12, 0);
      paint(disc(0.015), PALETTE.ink, -0.11, 0.02);
      for (const dx of [0.2, 0.25]) paint(flat(0.02, 0.16), PALETTE.leaf, dx, -0.07);
      paint(dome(0.06), PALETTE.rose, -0.22, -0.16);
    } else if (world === 'sweet') {
      paint(dome(0.3).scale(1, 0.5, 1), '#fff2e4', 0, -0.23);
      paint(flat(0.26, 0.2), '#c98a4a', -0.1, -0.06);
      paint(triangle(0.19), '#8a5530', -0.1, 0.1);
      paint(flat(0.07, 0.11), '#ff8fb8', -0.1, -0.1);
      paint(flat(0.02, 0.2), CLOTH, 0.18, -0.07);
      paint(disc(0.09), '#ff6fa3', 0.18, 0.07);
      paint(new THREE.RingGeometry(0.035, 0.055, 14), CLOTH, 0.18, 0.07);
    } else {
      for (const [k, col] of [PALETTE.rose, PALETTE.gold, PALETTE.moss, PALETTE.lilac].entries()) paint(new THREE.RingGeometry(0.2 - k * 0.025, 0.225 - k * 0.025, 18, 1, 0, Math.PI), col, 0.08, -0.06);
      paint(new THREE.CircleGeometry(0.17, 3, -Math.PI / 2), '#9b7a5c', -0.14, -0.08);
      paint(flat(0.3, 0.05), PALETTE.moss, -0.14, 0);
      paint(flat(0.03, 0.08), PALETTE.woodDark, -0.16, 0.05);
      paint(disc(0.055), PALETTE.leaf, -0.16, 0.11);
      for (const [dx, dy, r] of [[0.19, -0.14, 0.06], [0.26, -0.15, 0.045], [-0.26, 0.15, 0.045], [-0.2, 0.15, 0.055]] as const) paint(disc(r), CLOTH, dx, dy);
    }
  });
  return { room: warm(out), back: warm(back) };
}

/** Three plates of supper round the table, its middle left for what stands there: a mesh of its own, shown at supper. */
export function supperParts(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const t = { x: GIFT_PLACES.table.x - FAMILY_ROOM.x, z: GIFT_PLACES.table.z - FAMILY_ROOM.z };
  for (const [dx, dz, food] of [[0.42, 0.02, '#e9a35a'], [0.02, -0.42, '#d96a5c'], [-0.05, 0.42, '#f2c45a']] as const) {
    out.push(part(new THREE.CylinderGeometry(0.15, 0.12, 0.035, 16), CLOTH, at(t.x + dx, 0.78, t.z + dz)));
    out.push(part(new THREE.RingGeometry(0.1, 0.13, 16).rotateX(-Math.PI / 2), PALETTE.sky, at(t.x + dx, 0.799, t.z + dz)));
    out.push(part(new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), food, at(t.x + dx, 0.797, t.z + dz)));
  }
  return warm(out);
}

export interface FamilyRoom {
  readonly spots: readonly Spot[];
  /** Whether she is in the room now. */
  inside(): boolean;
  /** Lays the table for supper, or clears it (hidden as the room is put up). */
  supper(on: boolean): void;
  update(): void;
}

/**
 * The room in the scene. `door` - the spot before the house's door outside; `out` - where she stands as she comes back
 * out of it and the way she looks; `passed` - the worlds whose pictures hang (read as the room is put up).
 */
export function createFamilyRoom(g: Game, scope: WorldScope, o: { door: { x: number; z: number }; out: { x: number; z: number; facing: number }; passed?: readonly WorldPicture[] }): FamilyRoom {
  const { scene, hero, cat, camera } = g;
  const parts = roomParts(o.passed);
  const room = buildSeasonPack(scene, parts.room, 'family-room'), back = buildSeasonPack(scene, parts.back, 'family-room-back');
  const supper = buildSeasonPack(scene, supperParts(), 'family-room-supper');
  let laid = false;
  for (const m of [room, back, supper]) {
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
      g.cam.target.set(to.x, y + 1.5, to.z); // in: behind her, into the room; out: in front of her and a little aside, looking back - she and the whole house in the frame (from behind, the camera stood under the roof's eave and the screen was all roof)
      g.cam.yaw = inside ? facing + Math.PI : facing + OUT_ASIDE;
      if (!inside) g.cam.dist = outDist(camera.aspect, window.innerHeight);     // the frame opens wide (the whole house on a phone held upright too) and closes to the game's own distance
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
    supper.visible = inside && laid;
    camera.far = inside ? ROOM_FAR : farOut; camera.updateProjectionMatrix();
    // the words that wait are not said indoors, and a word of the meadow still on the screen goes (./words.ts keeps its
    // own for when she comes out)
    if (inside) clearLater();
    if (inside && g.speech.shown?.key.startsWith('glade_')) g.speech.caption(null);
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
    supper(on) { laid = on; supper.visible = on && wasIn; },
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
