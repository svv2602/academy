// Mom and dad at home on the glade (the plan of 2026-12-14, step A): their own models on the game's UAL skeleton
// (tools/hero/fit_adult.py, models-src/glade/mom.glb and dad.glb, the glade's pack), playing the clips of the shared
// hero/anims.glb. This module gives them as figures to place: where they stand, the family house and its scenes are the
// caller's (src/worlds/glade/family-house.ts).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { gltf } from '../../core/assets';

/** What a parent does: each is one clip of the shared hero/anims.glb. */
export type ParentClip = 'idle' | 'talk' | 'wave' | 'yes' | 'give' | 'water' | 'tea' | 'sit' | 'fix' | 'walk' | 'dance';
export const PARENT_CLIPS: readonly ParentClip[] = ['idle', 'talk', 'wave', 'yes', 'give', 'water', 'tea', 'sit', 'fix', 'walk', 'dance'];
/** The clip of the Universal Animation Library each plays. */
export const CLIP_OF: Readonly<Record<ParentClip, string>> = {
  idle: 'Idle_Loop', talk: 'Idle_Talking_Loop', wave: 'Spell_Simple_Shoot', yes: 'Yes', give: 'Interact',
  water: 'Farm_Watering', tea: 'Consume', sit: 'Sitting_Idle_Loop', fix: 'Fixing_Kneeling', walk: 'Walk_Loop', dance: 'Dance_Loop',
};

export interface Parent {
  /** Feet at 0, facing +z; the caller sets its position and rotation and adds it to the scene. */
  readonly object: THREE.Object3D;
  /** The right hand: a cup, a watering can or a hammer hangs here. */
  readonly hand: THREE.Object3D;
  /** The top of the head over the feet, metres: a sign or a speech cloud goes above. */
  readonly height: number;
  /** Plays a clip; with `once` it resolves at the clip's end (then back to 'idle'), without it at once (the clip loops). */
  play(clip: ParentClip, opts?: { once?: boolean }): Promise<void>;
  update(dt: number): void;
}

/** Their heights: the files are made to them (tools/hero/fit_adult.py <height_m>). */
export const MOM_HEIGHT = 1.72, DAD_HEIGHT = 1.82;
/** The seat height 'sit' is posed for, metres over the ground under the figure. */
export const SEAT_HEIGHT = 0.41;
/**
 * The pelvis joint behind the figure's place when sitting, m: the place is the middle of the seat, and the knees of the
 * pose come some 0.38 m ahead of the pelvis - at the seat's front edge, the shins before it.
 */
export const SIT_BACK = 0.05;
const FADE = 0.25;

export async function loadParent(file: 'mom' | 'dad', height: number): Promise<Parent> {
  const [src, anims] = await Promise.all([gltf(`glade/${file}`), gltf('hero/anims')]);
  const model = cloneSkinned(src.scene);
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    mat.metalness = 0;
    m.material = mat;
    m.castShadow = true;
    m.frustumCulled = false;
  });
  const object = new THREE.Group();
  object.name = `parent-${file}`;
  object.add(model);
  const hand = model.getObjectByName('hand_r')!;
  // the shared clips move the pelvis of the library's skeleton: scaled to this one's legs by the two rest poses
  const restY = (root: THREE.Object3D) => { root.updateMatrixWorld(true); return root.getObjectByName('pelvis')!.getWorldPosition(new THREE.Vector3()).y; };
  const by = restY(model) / restY(anims.scene);
  const mixer = new THREE.AnimationMixer(model), actions = new Map<ParentClip, THREE.AnimationAction>();
  for (const c of PARENT_CLIPS) {
    const clip = anims.animations.find((a) => a.name === CLIP_OF[c])?.clone();
    if (!clip) continue;
    for (const t of clip.tracks) if (t.name === 'pelvis.position') t.values = t.values.map((v) => v * by);
    actions.set(c, mixer.clipAction(clip));
  }
  // sitting: the pelvis of the seated pose rests SEAT_HEIGHT over the ground and SIT_BACK behind the figure's place (the
  // figure moved as a whole - the clip's own pelvis sits far behind its feet, behind the seat)
  const sit = (() => {
    const a = actions.get('sit');
    if (!a) return { lift: 0, ahead: 0 };
    a.play(); mixer.update(0); model.updateMatrixWorld(true);
    const at = model.getObjectByName('pelvis')!.getWorldPosition(new THREE.Vector3());
    a.stop();
    return { lift: SEAT_HEIGHT + SIT_PELVIS * height - at.y, ahead: -SIT_BACK - at.z };
  })();
  let now: THREE.AnimationAction | null = null, nowName: ParentClip | null = null, done: (() => void) | null = null;
  function start(c: ParentClip, once: boolean) {
    const a = actions.get(c);
    if (!a) return;
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    if (now && now !== a) a.crossFadeFrom(now, FADE, false);
    a.play();
    now = a; nowName = c;
    model.position.set(0, c === 'sit' ? sit.lift : 0, c === 'sit' ? sit.ahead : 0);
  }
  start('idle', false);
  return {
    object, hand, height,
    play(c, opts) {
      if (done) { const d = done; done = null; d(); }
      if (!opts?.once && c === nowName) return Promise.resolve();
      start(c, !!opts?.once);
      return opts?.once ? new Promise((r) => { done = r; }) : Promise.resolve();
    },
    update(dt) {
      mixer.update(dt);
      // a clip played once has ended (no mixer listener: a world's handlers go through its scope, TECH-15)
      if (done && now && !now.isRunning()) { const d = done; done = null; start('idle', false); d(); }
    },
  };
}
/** The pelvis joint over the seat when sitting, as a share of the height (the thighs' thickness under it). */
const SIT_PELVIS = 0.06;

export async function loadParents(): Promise<{ mom: Parent; dad: Parent }> {
  const [mom, dad] = await Promise.all([loadParent('mom', MOM_HEIGHT), loadParent('dad', DAD_HEIGHT)]);
  return { mom, dad };
}
