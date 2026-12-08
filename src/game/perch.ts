import * as THREE from 'three';

/**
 * Places to sit up high (the customer's words of 2026-12-07 21:58: «места посидеть» for the flight on bought wings; the
 * lead's choice of 2026-12-08: the pose by code over Idle, no new file - her set of clips has no sitting one). Standing on
 * a top higher than PERCH_MIN over the relief (a roof, a rock, a tier of the cake: WorldGround.support), she gets the
 * button «Посидіти»: she sits down on it, the camera draws back and up to look over the world; any move, a jump, or
 * something taking the controls - she stands up. Nothing is saved.
 */

/** m over the relief: a top she stands on this high is a place to sit. */
export const PERCH_MIN = 1.5;
/** The camera while she sits: its distance (m) and its least pitch (rad) - back and up, over the world. */
export const PERCH_CAM = { dist: 8.5, pitch: 0.55 } as const;

/**
 * The sitting pose, in turns from her Idle (rad, about her right-hand axis; minus - forward): the thighs forward and a
 * little up, the shins folded back under the knees; `drop` - m her body goes down so the pelvis rests on the top.
 */
export const SIT = { thigh: -1.75, calf: 2.05, drop: 0.42 } as const;

const axis = new THREE.Vector3(), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), turn = new THREE.Quaternion();

/** Turns `bone` by `angle` about the axis `right` given in world space, after its pose of the frame. */
function turnBone(bone: THREE.Object3D, right: THREE.Vector3, angle: number) {
  const parent = bone.parent!;
  parent.updateWorldMatrix(true, false);
  parent.getWorldQuaternion(pq);
  turn.setFromAxisAngle(right, angle);
  // the bone's world turn after: turn * parent * local => its new local is parent⁻¹ * turn * parent * local
  q.copy(pq).invert().multiply(turn).multiply(pq);
  bone.quaternion.premultiply(q);
  bone.updateMatrixWorld(true);
}

/** The bones of the legs the pose bends: both thighs and calves of a model of the UAL skeleton. Null if it lacks one. */
export function legsOf(model: THREE.Object3D): { thighs: THREE.Object3D[]; calves: THREE.Object3D[] } | null {
  const get = (n: string) => model.getObjectByName(n) ?? null;
  const thighs = [get('thigh_l'), get('thigh_r')], calves = [get('calf_l'), get('calf_r')];
  if ([...thighs, ...calves].some((b) => !b)) return null;
  return { thighs: thighs as THREE.Object3D[], calves: calves as THREE.Object3D[] };
}

/**
 * Puts the sitting pose on the frame's Idle: the thighs turned forward, then the calves back. `root` - her root (its
 * turn gives her right-hand axis), `model` - set SIT.drop under `base` (its height standing; in her root's units, so it
 * goes with her size). Call after the mixer of the frame.
 */
export function sitPose(root: THREE.Object3D, model: THREE.Object3D, legs: NonNullable<ReturnType<typeof legsOf>>, base: number) {
  root.updateMatrixWorld(true);
  axis.set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(q)).normalize();
  for (const b of legs.thighs) turnBone(b, axis, SIT.thigh);
  for (const b of legs.calves) turnBone(b, axis, SIT.calf);
  model.position.y = base - SIT.drop;
}

/** Whether she stands on a place to sit: on the ground of a top (`ground`) that high over the relief under her. */
export const perched = (grounded: boolean, ground: number, relief: number, feet: number) =>
  grounded && ground - relief >= PERCH_MIN && Math.abs(feet - ground) < 0.05;
