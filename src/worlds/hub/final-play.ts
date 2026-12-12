/**
 * The final chapter at the Tree, played in the hub (WORLD-06; what it is made of: ./final.ts). As the hub loads with the
 * chapter due, the residents' models are loaded (`loadResidents`): the first world's are the core's; a world's own file
 * is asked for where the network is there or its world is whole in the cache - otherwise, and where a load fails, the
 * resident is its figure (one mesh of its colours), and nothing is written to the console. Once she is free (the tour,
 * an arch waking and any word over), the chapter takes the controls:
 *   1. the light of the Star flies from the sky's arch to its nest; the cat: hub_sky_home;
 *   2. the residents come out of their arches, world by world in the order of the shelf, and walk to their places round
 *      the Tree; the cat: hub_final_gather;
 *   3. the Tree blooms (./tree-look.ts `bloom`); the cat: hub_final_bloom;
 *   4. each world's first says its thanks in its own voice; the others are glad (their Cheer, where a model has one);
 *   5. they walk home into their arches; the mark of the bloom is kept (src/game/bloom.ts); the cat: hub_final_free; the
 *      controls come back, and the stop point lets the achievement «Дерево розквітло» in.
 * A page closed in the middle keeps no mark: the chapter plays again at the next entry. Its times are game time.
 *
 * Draw calls: the residents cast no shadow (a round spot under each, one InstancedMesh), each model its own meshes - the
 * frame of the chapter is heavier than the hub's 80 while they are on the glade (measured: tools/calls.mjs); they are
 * taken out of the scene as they go home.
 */
import * as THREE from 'three';
import { rig, tint, type Rig } from '../../core/assets';
import { sfx, speaking } from '../../core/audio';
import { Actor } from '../../game/actor';
import { markBloomed } from '../../game/bloom';
import type { Game } from '../../game/context';
import { buildAdult } from '../../game/hero';
import { wearRegalia } from '../../game/regalia';
import { wearBirdMarks } from '../../game/bird-marks';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { playScene } from '../../game/stage';
import { stopPoint } from '../../game/stops';
import { bindAchievements } from '../../ui/achieve';
import { sceneHold } from '../../core/quality';
import type { SpokenKey } from '../../ui/strings';
import { RESIDENTS, TIMES, archOf, ownFile, placeOf, type Resident } from './final';
import { NESTS, PORTALS, TREE, trunkR } from './layout';
import type { TreeLook } from './tree-look';

/** A resident loaded: its rig, and whether it is its figure (its model not to be had). */
export interface Loaded { rig: Rig; figure: boolean }

/** The status of a world's files in the cache (src/core/worldcache.ts), as the hub asks it. */
type Status = (world: string) => Promise<string>;

/**
 * The residents' rigs, in the order of RESIDENTS. `status`: the cache's word on a world ('ready' - every file there);
 * `online`: the browser's. A world's own file is asked for only online or with its world ready.
 */
export const loadResidents = (status: Status, online: () => boolean): Promise<Loaded[]> => loadSome(RESIDENTS, status, online);

/** The rigs of `list` (residents of RESIDENTS), in its order, by the same rule (the hub's carollers take a few: ./carols.ts). */
export async function loadSome(list: readonly Resident[], status: Status, online: () => boolean): Promise<Loaded[]> {
  const worlds = [...new Set(list.filter(ownFile).map((r) => r.world))];
  const ready = new Map(await Promise.all(worlds.map(async (w) => [w, await status(w).then((s) => s === 'ready', () => false)] as const)));
  return Promise.all(list.map(async (r): Promise<Loaded> => {
    if (ownFile(r) && !online() && !ready.get(r.world)) return { rig: figureRig(r), figure: true };
    try {
      return { rig: await lookRig(r), figure: false };
    } catch {
      return { rig: figureRig(r), figure: true };
    }
  }));
}

async function lookRig(r: Resident): Promise<Rig> {
  const l = r.look;
  if (l.kind === 'adult') {
    const out = await buildAdult({ dress: l.dress, hair: l.hair, trim: l.trim }, l.h, l.head);
    // her regalia (the first world's queen: src/worlds/fairy/queen-look.ts, the same look) on her bones, made as she stands
    if (l.regalia) wearRegalia(out, out.root, l.regalia);
    return out;
  }
  const out = await rig(l.path, l.h, l.smooth ?? false);
  if (l.tint) tint(out.model, { ...l.tint });
  if (l.marks) wearBirdMarks(out.model, l.marks);
  // the first world's mushroom king (src/worlds/fairy/king-look.ts, the same look): no mushroom in hand, his crown
  if (l.hide || l.regalia) {
    const bones: Record<string, THREE.Object3D> = {};
    out.model.traverse((o) => { if ((o as THREE.Bone).isBone) bones[o.name] = o; if (o.name === l.hide) o.visible = false; });
    if (l.regalia && bones.Head) wearRegalia({ bones, headBone: bones.Head }, out.root, l.regalia);
  }
  if (r.figure.lift) out.model.position.y += r.figure.lift;
  return out;
}

/** A resident as its figure: a capsule of its height and colour, the mark of its kind on top - one painted mesh. */
export function figureRig(r: Resident): Rig {
  const f = r.figure, parts: [THREE.BufferGeometry, string][] = [];
  const h = Math.max(f.h, f.r * 2 + 0.01);
  parts.push([new THREE.CapsuleGeometry(f.r, h - f.r * 2, 3, 8).translate(0, h / 2, 0), f.color]);
  if (f.top) parts.push([new THREE.SphereGeometry(f.r * 0.7, 8, 6).translate(0, h + f.r * 0.3, 0), f.top]);
  if (f.hat) parts.push([new THREE.ConeGeometry(f.r * 1.9, h * 0.35, 8).translate(0, h * 1.12, 0), f.hat]);
  const geo = new THREE.BufferGeometry(), pos: number[] = [], nrm: number[] = [], col: number[] = [], c = new THREE.Color();
  for (const [g0, hex] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    c.set(hex);
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i) + (f.lift ?? 0), p.getZ(i)); nrm.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    g0.dispose(); if (g !== g0) g.dispose();
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  mesh.name = `figure-${r.id}`;
  const root = new THREE.Group(), model = new THREE.Group();
  model.add(mesh); root.add(model);
  return { root, model, clips: new Map() };
}

/** What the hub hands the chapter: the tree to bloom, whether she is free for it to start, the controls. */
export interface FinalHost {
  readonly g: Game;
  readonly tree: () => TreeLook;
  /** She is free and nothing of the hub's own is due first (the tour, an arch waking, Pip's meeting): the chapter may start. */
  readonly free: () => boolean;
}

/** The phase of the chapter (for the walkthrough): before it, each of its steps, after it. */
export type FinalPhase = 'due' | 'light' | 'gather' | 'bloom' | 'thanks' | 'home' | 'done';

export function createFinal(host: FinalHost, loaded: readonly Loaded[], scope: WorldScope) {
  const { g } = host;
  const ws = g.ws;
  // the stop points of this game (the achievement of the bloom, at the chapter's end): a world's conversation binds them,
  // and the hub has none - launched straight into the hub (a reload where she stopped), nothing else would
  bindAchievements(g);
  let phase: FinalPhase = 'due', clock = 0, quick = false;
  const said: string[] = [];
  const waits: { at: number; done: () => void }[] = [];
  /** s of game time (none with `quick`: the walkthrough on a slow runner, `__game.final.quick`). */
  const wait = (s: number) => new Promise<void>((done) => { waits.push({ at: clock + (quick ? 0 : s), done }); });

  // the residents on the glade: each an actor with no shadow of its own, a round spot under it (one call for all)
  const actors = loaded.map((l, i) => {
    const a = new Actor(l.rig);
    a.root.visible = false;
    a.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false; });
    a.play('Idle');
    return { a, r: RESIDENTS[i], place: placeOf(i), arch: archOf(RESIDENTS[i].shelf), from: 0, to: 0, k: 0, out: false, home: false };
  });
  const blobs = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#1d2a14', transparent: true, opacity: 0.25, depthWrite: false }), actors.length);
  blobs.name = 'final-blobs'; blobs.renderOrder = 1; blobs.visible = false; blobs.frustumCulled = false;
  g.scene.add(blobs);
  const added = () => { for (const x of actors) g.scene.add(x.a.root); };
  scope.own(() => {
    sceneHold.on = false;
    for (const x of actors) x.a.root.removeFromParent();
    blobs.removeFromParent(); blobs.geometry.dispose(); (blobs.material as THREE.Material).dispose();
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), at = new THREE.Vector3();

  const line = async (key: SpokenKey, speaker?: string) => { said.push(key); await g.speech.line(key, 'story', 0, speaker); };
  /**
   * The wide view of the glade (the frame of a task's camera, src/game/camera.ts `camTask`): from between two arches on
   * her side, `dist` m from the Tree's axis, looking at its height `y` - the Tree, the ring of the residents, the arches.
   * Null: as ever (a speaker's turn has its focus).
   */
  const wide = (y: number, dist: number, pitch: number) => {
    const hp = g.hero.root.position, yaw = Math.atan2(hp.x - TREE.x, hp.z - TREE.z) + Math.PI / PORTALS.length;
    g.camTask = { target: new THREE.Vector3(TREE.x, y, TREE.z), yaw, pitch, dist, catAt: hp.clone() };
  };
  const above = (p: { x: number; z: number }, y: number) => new THREE.Vector3(p.x, y, p.z);

  /** The residents of the world on `shelf` come out of its arch and walk to their places, one after another. */
  const comeOut = async (shelf: number) => {
    const of = actors.filter((x) => x.r.shelf === shelf);
    g.sparks.burst(above(archOf(shelf), 2.4), PORTALS[shelf].colour, 30, 2.5);
    of.forEach((x, k) => { x.from = clock + (quick ? 0 : k * TIMES.next); x.to = x.from + (quick ? 0 : TIMES.walk); x.out = true; x.home = false; });
  };
  const goHome = () => {
    actors.forEach((x, i) => { x.from = clock + (quick ? 0 : (i % 5) * TIMES.next); x.to = x.from + (quick ? 0 : TIMES.home); x.home = true; });
  };

  const play = async () => {
    // the meter of the quality holds while the chapter draws its crowd (src/core/quality.ts sceneHold): no drop mid-scene
    sceneHold.on = true;
    // 1. the light of the Star to its nest
    phase = 'light';
    const nest = NESTS[4], sky = archOf(4);
    g.cam.focus = new THREE.Vector3(Math.sin(nest.a) * trunkR(nest.y), nest.y, Math.cos(nest.a) * trunkR(nest.y));
    sfx('chime');
    for (let k = 0; k <= 4; k++) g.sparks.burst(new THREE.Vector3(sky.x + (Math.sin(nest.a) * trunkR(nest.y) - sky.x) * k / 4, 2.5 + (nest.y - 2.5) * k / 4, sky.z + (Math.cos(nest.a) * trunkR(nest.y) - sky.z) * k / 4), PORTALS[4].colour, 14, 1.2);
    ws.flags.sky_home = true;   // its word of coming home is the chapter's (./index.ts worldWord)
    const home = line('hub_sky_home');
    await wait(TIMES.light);
    await home;
    // 2. the residents of the five worlds
    phase = 'gather';
    added(); blobs.visible = true;
    g.cam.focus = null;
    wide(2.5, 17, 0.2);
    const gather = line('hub_final_gather');
    for (let shelf = 0; shelf < PORTALS.length; shelf++) { await comeOut(shelf); await wait(TIMES.world); }
    await wait(TIMES.walk);
    await gather;
    // 3. the Tree blooms
    phase = 'bloom';
    wide(8, 18, 0.12);
    sfx('fanfare');
    for (const n of NESTS) g.sparks.burst(new THREE.Vector3(Math.sin(n.a) * trunkR(n.y), n.y, Math.cos(n.a) * trunkR(n.y)), PORTALS[n.shelf].colour, 24, 1.5);
    bloomFrom = clock;
    const bloom = line('hub_final_bloom');
    await wait(TIMES.bloom);
    for (const [i, c] of ['#ffffff', '#ffd9ec', '#fff2c4'].entries()) g.sparks.burst(new THREE.Vector3(TREE.x, 12 + i * 2, TREE.z), c, 40, 6);
    await bloom;
    // 4. the thanks of the five worlds, each by its first
    phase = 'thanks';
    g.camTask = null;
    for (const x of actors.filter((y) => y.r.thanks)) {
      g.cam.focus = above(x.place, 1.4);
      for (const o of actors) if (o.r.shelf === x.r.shelf && o !== x && o.a.has('Cheer') && o.a.has('Idle')) o.a.once('Cheer', 'Idle');
      await line(x.r.thanks as SpokenKey, x.r.emoji);
    }
    // 5. home; the bloom kept; the cat's last word
    phase = 'home';
    g.cam.focus = null;
    wide(4, 17, 0.18);
    goHome();
    await wait(TIMES.home + 4 * TIMES.next + 0.2);
    blobs.visible = false;
    g.camTask = null;
    if (markBloomed(ws, dayKey(new Date()))) g.persist();
    await line('hub_final_free');
    phase = 'done';
  };

  let bloomFrom: number | null = null;
  let started = false;
  return {
    /** The frame (game time): the waits of the chapter, the residents' walks, the bloom; and its start once she is free. */
    update(dt: number) {
      clock += dt;
      for (let i = waits.length - 1; i >= 0; i--) if (clock >= waits[i].at) { const w = waits.splice(i, 1)[0]; w.done(); }
      if (!started && host.free() && !speaking()) {
        started = true;
        // the stage of src/game/context.ts taken when wanted, as the board's: the hub's tests read the hub without the game's canvas
        void import('../../game/context').then(({ createStage }) => playScene(createStage(g, () => { g.camTask = null; sceneHold.on = false; }), 'final chapter', play))
          .then((end) => {
            if (end === 'refused') { started = false; return; }     // busy by the time the import came: once she is free again
            if (phase === 'done') void stopPoint('finale');
          });
      }
      if (bloomFrom !== null) {
        const k = quick ? 1 : Math.min(1, (clock - bloomFrom) / TIMES.bloom);
        host.tree().bloom(k);
        if (k >= 1) bloomFrom = null;
      }
      let n = 0;
      for (const x of actors) {
        if (!x.out) continue;
        const t = x.to > x.from ? Math.min(1, Math.max(0, (clock - x.from) / (x.to - x.from))) : clock >= x.from ? 1 : 0;
        const e = t * t * (3 - 2 * t), [a, b] = x.home ? [x.place, x.arch] : [x.arch, x.place];
        const px = a.x + (b.x - a.x) * e, pz = a.z + (b.z - a.z) * e;
        const shown = x.home ? t < 1 : clock >= x.from;
        x.a.root.visible = shown;
        const grow = x.home ? Math.min(1, (1 - t) * 4) : Math.min(1, t * 4);
        x.a.root.scale.setScalar(Math.max(0.05, grow));
        x.a.root.position.set(px, 0, pz);
        const walking = t > 0 && t < 1;
        x.a.face(walking ? Math.atan2(b.x - a.x, b.z - a.z) : x.place.facing, dt, 6);
        if (walking && x.a.has('Walk')) x.a.play('Walk'); else if (x.a.playing === 'Walk') x.a.play('Idle');
        x.a.update(dt);
        if (x.home && t >= 1) { x.out = false; x.a.root.removeFromParent(); continue; }
        blobs.setMatrixAt(n++, m.compose(at.set(px, 0.03, pz), q.identity(), s.setScalar(shown ? x.r.figure.r * 1.2 * grow : 0)));
      }
      blobs.count = n;
      blobs.instanceMatrix.needsUpdate = true;
    },
    /** Whether the chapter holds the hub now (Pip and the hub's own words wait for it). */
    on: () => started && phase !== 'done',
    /** For the walkthrough (?debug, `__game.final`). */
    debug: {
      state: () => ({
        phase, said: [...said], held: sceneHold.on,
        residents: actors.map((x, i) => ({ world: x.r.world, id: x.r.id, figure: loaded[i].figure, shown: x.a.root.visible && !!x.a.root.parent, x: +x.a.root.position.x.toFixed(2), z: +x.a.root.position.z.toFixed(2) })),
      }),
      /** On a slow runner: every walk and wait of the chapter at once (its lines still said whole). */
      quick: (on: boolean) => { quick = on; },
    },
  };
}
export type FinalPlay = ReturnType<typeof createFinal>;
