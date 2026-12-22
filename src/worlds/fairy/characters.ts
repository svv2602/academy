import * as THREE from 'three';
import { tint } from '../../core/assets';
import { Actor, shadowFromBody } from '../../game/actor';
import type { Game } from '../../game/context';
import { createGear, type Gear } from '../../game/gear';
import type { WorldScope } from '../../game/scope';
import type { SpokenKey } from '../../ui/strings';
import type { Npc as WorldNpc } from '../../game/world';
import type { FairyLoads } from './load';
import { wearRegalia } from '../../game/regalia';
import { KING_HIDDEN, KING_REGALIA, KING_TINT } from './king-look';
import { QUEEN_REGALIA, QUEEN_WINGS } from './queen-look';
import { QUESTS, chainDone, type QuestDef } from './quests';
import { shownCharacters } from '../../game/in-order';
import { colliders, type Collider } from './terrain';

/** A friend of the first world: its quest and the greeting it says the first time (`<id>_hi`, src/worlds/fairy/strings.ts; the queen's - her ask for hide-and-seek). */
export type Friend = QuestDef & { hi: SpokenKey; asks: readonly (SpokenKey | null)[] };
/**
 * The world's characters (WorldDef.characters): the shared conversation reads them, the npcs below are made of them.
 * Each that still asks its own story (the fox, the mushroom king: A3c, 2026-12-15; the queen plays hide-and-seek since 2026-12-22) asks it in its own words (`<id>_tale`, item 1 of 2026-12-11); the other steps - the cat's words.
 */
export const FRIENDS: readonly Friend[] = QUESTS.map((q) => ({ ...q, hi: q.hi ?? (`${q.id}_hi` as const),
  asks: q.steps.map(() => null) }));

/**
 * `here` - in the world now (WorldDef.inOrder: in a game that goes in order only the next friend is; ./index.ts sets the
 * world's rule): out of it, the figure, its mark and its horn are not drawn, its talk is off and its place lets her
 * through (`body.away`), while the stars and glades laid out still keep clear of it.
 */
export interface Npc extends WorldNpc { def: Friend; here: boolean; body: Collider }

export interface Characters {
  /** The quest characters in the order of QUESTS; the same array for the whole game (window.__game reads it). */
  readonly npcs: Npc[];
  npc(id: QuestDef['id']): Npc;
  /** The gold of the marks over the characters, shared by every star of the world. */
  readonly starMat: THREE.MeshStandardMaterial;
  /** The queen's own crown on her head (hidden while it is out in her game of hide-and-seek, ./crown-play.ts). */
  readonly queenCrown: THREE.Mesh;
  /** The heroine's items (src/game/gear.ts): head, wand, wings (the petals below, the butterfly or none) and the trail. */
  readonly gear: Gear;
  /** After the heroine has moved: her wings beat fast in the air (and her trail sparkles), the queen's slowly. */
  wings(time: number, grounded: boolean): void;
  /** The characters, their marks, the unicorn's horn and the queen's crown; the next friend appears with a sparkle. */
  update(dt: number, time: number): void;
}

/**
 * The heroine's wings and items, and the quest characters (ARCH-05). `playing` is read in every frame: while a friend's own
 * game is on (the deer's star search, the queen's hide-and-seek), its mark is hidden - over the queen it would give her away.
 */
export function createCharacters(g: Game, L: FairyLoads, playing: (id: QuestDef['id']) => boolean, scope: WorldScope, inOrder = false): Characters {
  const { scene, hero, ws, groundY } = g;
  const { uniRig, foxRig, kingRig, deerRig, queenRig, starGeo } = L;
  // Fairy wings: two translucent petals behind the shoulders.
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0); wingShape.bezierCurveTo(0.15, 0.5, 0.75, 0.62, 0.72, 0.2); wingShape.bezierCurveTo(0.7, -0.02, 0.3, -0.05, 0.12, -0.02);
  wingShape.bezierCurveTo(0.5, -0.2, 0.5, -0.55, 0.28, -0.5); wingShape.bezierCurveTo(0.1, -0.45, 0.02, -0.2, 0, 0);
  const wingGeo = new THREE.ShapeGeometry(wingShape, 8);
  const addWings = (to: THREE.Object3D, color: string, y: number, size: number, opacity = 0.55, back = -0.13) => [1, -1].map((side) => {
    const mesh = new THREE.Mesh(wingGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    mesh.scale.set(side * size, size, size); mesh.position.set(0, y, back);
    to.add(mesh);
    return { mesh, side };
  });
  // The heroine's wings hang a little below her shoulders (as they did on the adult body: 1.08 under 1.17).
  const wings = addWings(hero.root, '#d8f6ff', L.heroRig.shoulder - 0.09, 0.8);
  // TECH-15: the petals hang on the heroine, who stays when the world is left - the world takes its petals off her itself.
  scope.own(() => { for (const w of wings) { hero.root.remove(w.mesh); w.mesh.material.dispose(); } wingGeo.dispose(); });
  // The petals are the item wings_petals, worn by default; the other items hang under her bones (./load.ts).
  const gear = createGear(L.heroRig, L.heroRig.gear, wings.map((w) => w.mesh), g.sparks);

  // ----- quest characters -----
  tint(uniRig.model, { Main: '#ffffff', Main_Light: '#fff4fb', Hair: '#ff9ed2', Hooves: '#ffd76a', Muzzle: '#ffd0e0', Eye_White: '#ffffff' });
  tint(foxRig.model, { Main: '#ff9a4d', Main_Light: '#fff3e2', Grey: '#6a4a3a', Black: '#4a3a3a' });
  tint(deerRig.model, { Main: '#d39a62', Main_Light: '#f8e3c4', Main_Dark: '#9a6a44', Hooves: '#6a4a3a', Eye_White: '#ffffff' });
  tint(kingRig.model, KING_TINT);
  // the mushroom king's own look (./king-look.ts): no mushroom in his hand, the crown on his cap
  const kingBones: Record<string, THREE.Object3D> = {};
  kingRig.model.traverse((o) => { if ((o as THREE.Bone).isBone) kingBones[o.name] = o; if (o.name === KING_HIDDEN) o.visible = false; });
  const rigs = { unicorn: uniRig, fox: foxRig, mushking: kingRig, deer: deerRig, queen: queenRig };
  const starMat = new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffb300', emissiveIntensity: 1.1, roughness: 0.3 });
  const npcs: Npc[] = FRIENDS.map((def) => {
    const actor = new Actor(rigs[def.id]);
    shadowFromBody(actor.root);
    const pos = new THREE.Vector3(def.x, groundY(def.x, def.z), def.z);
    actor.root.position.copy(pos); actor.heading = def.heading; actor.root.rotation.y = def.heading;
    scene.add(actor.root);
    actor.play('Idle');
    // its place in the colliders in the order it always took (the order decides where the ground stars lie)
    const body: Collider = { x: def.x, z: def.z, r: 0.8 };
    colliders.push(body);
    const mark = new THREE.Mesh(starGeo, starMat);
    scene.add(mark);
    return { def, actor, pos, mark, idle: 'Idle', timer: 3 + Math.random() * 5, here: true, body };
  });
  /** Who is in the world by the chains done (WorldDef.inOrder); `sparkle` - one who comes in now does so with a burst. */
  const place = (sparkle: boolean) => {
    const ids = inOrder ? shownCharacters(FRIENDS, ws.quests) : null;
    for (const n of npcs) {
      const here = ids === null || ids.includes(n.def.id);
      if (here === n.here) continue;
      n.here = here; n.actor.root.visible = here; n.body.away = !here;
      if (here && sparkle) g.sparks.burst(n.pos.clone().setY(n.pos.y + 1), '#fff2a8', 40, 3);
    }
  };
  place(false);
  const npc = (id: QuestDef['id']) => npcs.find((n) => n.def.id === id)!;
  // the queen's own look (./queen-look.ts): lilac wings behind her mantle, the mantle, her loose hair and her crown on her bones
  const queenWings = addWings(queenRig.root, QUEEN_WINGS.color, 1.25, 1.0, QUEEN_WINGS.opacity, -0.15);
  const regalia = wearRegalia(queenRig, npc('queen').actor.root, QUEEN_REGALIA);
  scope.own(() => regalia.dispose());
  const kingRegalia = wearRegalia({ bones: kingBones, headBone: kingBones.Head }, npc('mushking').actor.root, KING_REGALIA);
  scope.own(() => kingRegalia.dispose());
  // Unicorn horn follows the head bone.
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.5, 12), new THREE.MeshStandardMaterial({ color: '#ffe68a', emissive: '#ffc94d', emissiveIntensity: 0.9, roughness: 0.3 }));
  horn.geometry.translate(0, 0.25, 0);
  scene.add(horn);
  let uniHead: THREE.Object3D | null = null;
  uniRig.model.traverse((o) => { if ((o as THREE.Bone).isBone && o.name === 'Head') uniHead = o; });
  const hornQ = new THREE.Quaternion(), hornDir = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);

  return {
    npcs, npc, starMat, gear,
    queenCrown: regalia.meshes.find((m) => m.name === 'regalia-crown')!,
    wings: (time, grounded) => {
      gear.update(time, grounded);
      wings.forEach((w) => { w.mesh.rotation.y = w.side * (0.55 + Math.sin(time * (grounded ? 5 : 22)) * 0.35); });
      queenWings.forEach((w) => { w.mesh.rotation.y = w.side * (0.55 + Math.sin(time * 4 + 1) * 0.3); });
    },
    // quest characters: turn to the heroine when she is close, otherwise live their own life
    update: (dt, time) => {
      const hp = hero.root.position;
      place(true);
      for (const n of npcs) {
        if (!n.here) { n.mark.visible = false; continue; }
        const d = Math.hypot(n.pos.x - hp.x, n.pos.z - hp.z);
        n.actor.face(d < 7 ? Math.atan2(hp.x - n.pos.x, hp.z - n.pos.z) : n.def.heading, dt, 3);
        if (!g.busy && (n.timer -= dt) < 0) {
          n.timer = 4 + Math.random() * 6;
          n.idle = d > 7 && n.actor.has('Eating') && Math.random() < 0.6 ? 'Eating' : n.actor.has('Idle_2') && Math.random() < 0.4 ? 'Idle_2' : 'Idle';
          n.actor.play(n.idle, 0.4);
        }
        const open = !chainDone(ws, n.def);
        n.mark.visible = open && !g.busy && !playing(n.def.id);
        n.mark.rotation.y = time * 2; n.mark.position.set(n.pos.x, n.pos.y + (n.def.id === 'unicorn' ? 3 : n.def.id === 'fox' ? 1.7 : 2.6) + Math.sin(time * 2.5) * 0.15, n.pos.z);
        n.actor.update(dt);
      }
      horn.visible = npc('unicorn').here;
      if (uniHead) {
        // The head bone points along the muzzle; the horn sits on the forehead and leans back a little.
        const hb = uniHead as THREE.Object3D;
        hb.getWorldPosition(horn.position); hb.getWorldQuaternion(hornQ);
        hornDir.set(0, 1, 0).applyQuaternion(hornQ);
        horn.position.addScaledVector(hornDir, 0.16).y += 0.2;
        hornDir.multiplyScalar(-0.3).y += 0.9;
        horn.quaternion.setFromUnitVectors(yAxis, hornDir.normalize());
      }
    },
  };
}
