import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { camDistance } from '../../core/tuning';
import { mat } from '../../core/style';
import type { Game } from '../../game/context';
import { petPlace } from '../../game/pets';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { createWaterfall, type FallLook } from '../../game/waterfall';
import { dressGlade, dressRoom, type GladeLook } from './secret-look';
import { GLADE, HOUSE, ROOM } from './layout';
import { BOULDERS, GLADE_FACE, GLADE_RING_R, REACH_ROCK, gladeRocks } from './hiding';

/**
 * The two secrets of the first world besides the chest (PLAY-10): optional, not needed by the story, each found once.
 *
 * - The glade behind the waterfall: a ring of rocks at the valley's south-east rim, closed but for a curtain of falling
 *   water that faces the valley; the heroine walks through the water, and walking into the middle of the glade finds it.
 * - The fairy house by the well: its door leads into a room (a closed floor far beyond the valley, ./terrain.ts walks it
 *   like the meadow, its walls hold her in); the fairy's music box on the table is the find; the door inside leads out.
 *
 * A find is the world's flag of its name (`glade`, `house`: also the ids of their items of the world description and
 * the names in WorldDef.secrets, which the book and the achievement "three secrets" read), 3 stars and the cat's line
 * once; coming back gives nothing again. Everything here is the world's and goes with it (`scope`).
 */
export const GLADE_FLAG = 'glade', HOUSE_FLAG = 'house';
/** m from the middle of the glade where walking in finds it. */
const FIND_R = 1.5;
/**
 * The camera on the glade, m from her: inside its ring of rocks the usual 5 m would stand in the rocks or in the water,
 * so it comes closer (as the room has its own, below). By where she stands, not by time: `GLADE_CAM` from the middle out
 * to `GLADE_CAM_IN` m, the usual distance from `GLADE_CAM_OUT` m on, a smooth step between - walking through the
 * entrance the camera moves with her steps, never a jump; standing still, it stays.
 */
/**
 * Out of the fairy's room: where she stands in front of the house's door (EXIT_OUT m out of it, facing away from the
 * house) and how the camera is turned round her. Straight behind her the camera stood in the house (the model reaches
 * about 3.6 m from its middle, the camera 5.8 m behind her) and the house vanished from the frame, its walls seen
 * from inside; 2 m farther it would still be in it. Turned by EXIT_CAM_TURN it stands at the house's side, outside it,
 * the house in the frame beside her, and the well (on the other side) out of the line to her.
 */
export const EXIT_OUT = 2.8, EXIT_CAM_TURN = -1.0;
export function exitPlace(): { at: { x: number; z: number }; facing: number; camTurn: number } {
  const hx = Math.sin(HOUSE.rot), hz = Math.cos(HOUSE.rot), d = DOOR_OUT + EXIT_OUT;
  return { at: { x: HOUSE.x + hx * d, z: HOUSE.z + hz * d }, facing: HOUSE.rot, camTurn: EXIT_CAM_TURN };
}
/** m from the house's middle to the spot in front of its door (where "go in" is offered). */
export const DOOR_OUT = 4.1;

export const GLADE_CAM = 2.4, GLADE_CAM_IN = GLADE.r - 0.6, GLADE_CAM_OUT = GLADE.r + 2.2;
/** The distance of the glade's camera with her `d` m from its middle and the usual distance `far`. */
export function gladeCamDist(d: number, far: number): number {
  const k = Math.min(1, Math.max(0, (d - GLADE_CAM_IN) / (GLADE_CAM_OUT - GLADE_CAM_IN)));
  return GLADE_CAM + (far - GLADE_CAM) * k * k * (3 - 2 * k);
}

export interface Secrets {
  readonly spots: readonly Spot[];
  /** Where the heroine stands for each find (the items of the description): the middle of the glade, before the music box. */
  readonly gladeAt: { x: number; z: number };
  readonly boxAt: { x: number; z: number };
  /** The door of the house outside, and inside the room. */
  readonly doorOut: THREE.Vector3;
  readonly doorIn: THREE.Vector3;
  /** Is the heroine in the room of the house now. */
  inRoom(): boolean;
  update(dt: number, time: number, canMove: boolean): void;
}


/**
 * The water of the glade's curtain (src/game/waterfall.ts): lighter and bluer than the forest's (`WATER`), as the first
 * world's sky and pond are; no spray of its own - ./pond.ts throws the mist and the spray at its foot. In the winter it
 * stands frozen down to the ground as the forest's does, and she walks through the ice as through the water.
 */
export const GLADE_WATER: FallLook = { deep: [0.12, 0.42, 0.68], light: [0.42, 0.78, 0.94], foam: [0.8, 0.88, 0.89], spray: null };

export function createSecrets(g: Game, scope: WorldScope): Secrets {
  const { scene, ws, groundY, ground, hero, cat } = g;
  const { line } = g.speech;
  const group = new THREE.Group();
  scene.add(group);   // the world's scope clears the scene as the world is left: the group and all it holds are freed with it

  // ---------- the glade behind the waterfall ----------
  // The curtain faces the valley's middle; the ring of rocks closes the rest.
  const face = GLADE_FACE, R = GLADE_RING_R;
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rocks = new THREE.InstancedMesh(rockGeo, mat.stone(), 40);
  let nRock = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  const rock = (x: number, z: number, r: number, h: number, spin: number, passable = false) => {
    q.setFromEuler(new THREE.Euler(0, spin, 0.2 * Math.sin(spin * 3)));
    m4.compose(pv.set(x, groundY(x, z) + h * 0.45, z), q, sv.set(r, h, r));
    rocks.setMatrixAt(nRock++, m4);
    if (!passable) ground.block(x, z, r * 0.9);
  };
  // the ring and the two pillars of the entrance (./hiding.ts): one mesh for the glade
  // the rock the springy mushrooms lead to holds her off only below its top (./mushrooms.ts mushroomColliders)
  gladeRocks().forEach((k, i) => rock(k.x, k.z, k.r, k.h, k.spin, i === REACH_ROCK));
  // the boulders the mysterious stars hide behind, across the valley: a mesh of their own (in the glade's they made it
  // span the valley, the glade's 40 rocks drawn from anywhere): ten boulders of 12 triangles drawn always, two calls with
  // the shadow - fewer than a mesh each, culled one by one
  const boulders = new THREE.InstancedMesh(rockGeo, mat.stone(), BOULDERS.length);
  boulders.name = 'boulders';
  BOULDERS.forEach((k, i) => {
    q.setFromEuler(new THREE.Euler(0, k.spin, 0.2 * Math.sin(k.spin * 3)));
    boulders.setMatrixAt(i, m4.compose(pv.set(k.x, groundY(k.x, k.z) + k.h * 0.45, k.z), q, sv.set(k.r, k.h, k.r)));
    ground.block(k.x, k.z, k.r * 0.9);
  });
  boulders.castShadow = true; boulders.receiveShadow = true;
  boulders.computeBoundingSphere();
  group.add(boulders);
  const ex = GLADE.x + Math.sin(face) * R, ez = GLADE.z + Math.cos(face) * R, ey = groundY(ex, ez);
  q.setFromEuler(new THREE.Euler(0, face, 0));
  m4.compose(pv.set(ex, ey + 4.1, ez), q, sv.set(2.6, 0.9, 1.3));
  rocks.setMatrixAt(nRock++, m4);
  rocks.count = nRock;
  rocks.castShadow = true; rocks.receiveShadow = true;
  group.add(rocks);
  // moss on the top of the lintel
  const moss = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat.moss());
  moss.position.set(ex, ey + 4.55, ez); moss.scale.set(2.2, 0.35, 1.1); moss.rotation.y = face;
  group.add(moss);

  // the curtain (the draw call of the flat sheet it replaced: no spray)
  const curtain = createWaterfall({ width: 2.5, height: 4, bulge: 0.25 }, GLADE_WATER);
  curtain.root.position.set(ex, ey, ez); curtain.root.rotation.y = face;
  curtain.sheet.renderOrder = 3;
  group.add(curtain.root);
  // the pool at its foot, and its foam
  const POOL_WATER = '#7cc8e8', POOL_ICE = '#b9dcea';
  const poolMat = new THREE.MeshStandardMaterial({ color: POOL_WATER, roughness: 0.2, transparent: true, opacity: 0.85 });
  let poolIce = false;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.7, 20), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(ex + Math.sin(face) * 0.6, ey + 0.04, ez + Math.cos(face) * 0.6);
  group.add(pool);
  const foam = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.7, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(ex, ey + 0.07, ez);
  group.add(foam);

  // inside: the look of the glade (./secret-look.ts) - its models come as the world loads
  let gladeLook: GladeLook | null = null;
  void dressGlade(group, groundY, face, (x, z, r) => ground.block(x, z, r)).then((l) => { gladeLook = l; });
  const gladeFound = () => ws.flags[GLADE_FLAG] === true;
  function findGlade() {
    ws.flags[GLADE_FLAG] = true;
    sfx('good');
    g.sparks.burst(g.above(hero.root.position, 1.2), '#ffb3e6', 30, 3);
    g.addStars(3, g.above(hero.root.position, 1.4));
    void line('secret_glade', 'hint', 5000);
  }

  // ---------- the fairy house and its room ----------
  const hx = Math.sin(HOUSE.rot), hz = Math.cos(HOUSE.rot);
  const outAt = { x: HOUSE.x + hx * DOOR_OUT, z: HOUSE.z + hz * DOOR_OUT };
  const doorOut = new THREE.Vector3(outAt.x, groundY(outAt.x, outAt.z), outAt.z);
  const wall = mat.cloth('plaster');
  const wood = mat.wood();
  const room = new THREE.Group();
  room.position.set(ROOM.x, ROOM.y, ROOM.z);
  const S = ROOM.half * 2, WALL_H = 3;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(S, S), mat.wood('#d8a878'));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  // four walls facing in, seen from inside only: a camera behind one sees through it into the room; no ceiling
  const walls = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(S, WALL_H), wall), a = (i * Math.PI) / 2;
    w.position.set(-Math.sin(a) * ROOM.half, WALL_H / 2, -Math.cos(a) * ROOM.half); w.rotation.y = a;
    walls.add(w);
  }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshStandardMaterial({ color: '#ff9ccf', roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.y = 0.01;
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 20), wood);
  table.position.set(0, 0.75, -2.2);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.75, 8), wood);
  leg.position.set(0, 0.37, -2.2);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 2.2), mat.cloth('lilac'));
  bed.position.set(-2.9, 0.25, 1.6);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 0.4), wood);
  shelf.position.set(2.9, 0.8, -ROOM.half + 0.25);
  // the find: the fairy's music box on the table, a small chest with a glowing lid
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.3), mat.own('glow', 'gold', 0.35, { emissive: 'goldGlow', roughness: 0.4 }));
  box.position.set(0, 0.93, -2.2);
  // the door inside, a framed rectangle on the near wall
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.1), mat.wood('door'));
  door.position.set(0, 1.05, ROOM.half - 0.02); door.rotation.y = Math.PI;
  room.add(floor, walls, rug, table, leg, bed, shelf, box, door);
  for (const o of room.children) { o.receiveShadow = true; o.castShadow = o !== walls && o !== floor && o !== rug; }
  const roomLook = dressRoom(room, ROOM.half, WALL_H, { floor, walls, bed });
  group.add(room);
  ground.block(ROOM.x, ROOM.z - 2.2, 0.9);          // the table
  ground.block(ROOM.x - 2.9, ROOM.z + 1.2, 0.8); ground.block(ROOM.x - 2.9, ROOM.z + 2.1, 0.8);   // the bed
  const doorIn = new THREE.Vector3(ROOM.x, ROOM.y, ROOM.z + ROOM.half - 1.1);
  const boxAt = { x: ROOM.x, z: ROOM.z - 2.2 + 1.3 };
  const houseFound = () => ws.flags[HOUSE_FLAG] === true;
  const inRoom = () => Math.abs(hero.root.position.x - ROOM.x) < ROOM.half + 2 && Math.abs(hero.root.position.z - ROOM.z) < ROOM.half + 2;

  // A short fade to and from white over the change of place (a style of its own: nothing shared changes for it).
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .25s;z-index:30';
  document.body.appendChild(veil);
  scope.own(() => { veil.remove(); });
  let moving = false;
  /**
   * The heroine (the cat and the pet with her) to `to`, facing `facing`: under the fade, the camera behind her at once -
   * turned by `camTurn` round her (out of the room: to the side, so it stands outside the house, see `exitPlace`).
   */
  function moveTo(to: { x: number; z: number }, facing: number, inside: boolean, camTurn = 0) {
    if (moving) return;
    moving = true; g.busy = true;
    veil.style.opacity = '1';
    scope.timeout(() => {
      const y = groundY(to.x, to.z);
      hero.root.position.set(to.x, y, to.z); hero.heading = facing; hero.root.rotation.y = facing;
      cat.root.position.set(to.x + Math.cos(facing) * 0.9, y, to.z - Math.sin(facing) * 0.9);
      const pet = g.pets.follower;
      if (pet) pet.root.position.copy(petPlace(to, facing)).setY(y);
      g.cam.target.set(to.x, y + 1.5, to.z); g.cam.yaw = facing + Math.PI + camTurn;
      g.camOverride = inside ? 4.2 : null;
      veil.style.opacity = '0';
      scope.timeout(() => { moving = false; g.busy = false; }, 250);
    }, 300);
  }
  let gladeCam = false;     // the camera's distance is the glade's now
  scope.own(() => { if (g.camOverride === 4.2 || gladeCam) g.camOverride = null; });
  /** The glade's camera: by where she stands near it; never over a distance another rule has set (the room's). */
  function gladeCamera(d: number) {
    if (!gladeCam && g.camOverride !== null) return;
    if (d >= GLADE_CAM_OUT) { if (gladeCam) { g.camOverride = null; gladeCam = false; } return; }
    g.camOverride = gladeCamDist(d, camDistance(g.camera.aspect)); gladeCam = true;
  }

  function openBox() {
    ws.flags[HOUSE_FLAG] = true;
    sfx('chime');
    g.sparks.burst(g.above(box.getWorldPosition(new THREE.Vector3()), 0.3), '#ffd166', 26, 2);
    g.addStars(3, g.above(box.getWorldPosition(new THREE.Vector3()), 0.6));
    void line('secret_house', 'hint', 5000);
  }

  const spots: Spot[] = [
    { pos: doorOut, r: 2.0, label: 'house_in', on: () => !moving, run: () => moveTo(doorIn, Math.PI, true) },
    { pos: doorIn, r: 1.6, label: 'house_out', on: () => !moving, run: () => { const o = exitPlace(); moveTo(o.at, o.facing, false, o.camTurn); } },
    { pos: new THREE.Vector3(boxAt.x, ROOM.y, boxAt.z), r: 1.7, label: 'house_look', on: () => !houseFound(), run: openBox },
  ];

  return {
    spots, doorOut, doorIn, inRoom,
    gladeAt: { x: GLADE.x, z: GLADE.z }, boxAt,
    update(dt, time, canMove) {
      // a frozen curtain churns no foam, and the pool at its foot is ice as the pond is (./sky.ts)
      const frozen = curtain.frozen();
      foam.visible = !frozen;
      if (frozen !== poolIce) { poolIce = frozen; poolMat.color.set(frozen ? POOL_ICE : POOL_WATER); poolMat.roughness = frozen ? 0.45 : 0.2; }
      if (!frozen) foam.scale.setScalar(1 + Math.sin(time * 6) * 0.12);
      // the room is drawn only with her in it or at its door inside: from the valley it lay in the camera's view far beyond
      // the fog and cost its draw calls at the shrine and the mushroom king (tools/calls.mjs)
      const near = Math.abs(hero.root.position.x - ROOM.x) < ROOM.half + 8 && Math.abs(hero.root.position.z - ROOM.z) < ROOM.half + 8;
      room.visible = near;
      if (near) roomLook.update(time);
      (box.material as THREE.MeshStandardMaterial).emissiveIntensity = houseFound() ? 0.15 : 0.35 + Math.sin(time * 3) * 0.2;
      const hp = hero.root.position, d = Math.hypot(hp.x - GLADE.x, hp.z - GLADE.z);
      gladeCamera(d);
      gladeLook?.update(time, d, g.camera.position);
      if (canMove && !gladeFound() && d < FIND_R) findGlade();
      void dt;
    },
  };
}
