// Mom and dad at home on the glade (the plan of 2026-12-14, step A: their own rig, clips of the shared hero/anims.glb).
// This module gives them as figures to place: where they stand, the family house and its scenes are the caller's
// (src/worlds/glade/family-house.ts). For now each is a stand-in of simple shapes with the same interface, so that
// the house and its scenes can be built before the rigged models come.
import * as THREE from 'three';
import { mat } from '../../core/style';

/** What a parent does: each is one clip of the shared hero/anims.glb once the models are rigged. */
export type ParentClip = 'idle' | 'talk' | 'wave' | 'yes' | 'give' | 'water' | 'tea' | 'sit' | 'fix' | 'walk' | 'dance';
export const PARENT_CLIPS: readonly ParentClip[] = ['idle', 'talk', 'wave', 'yes', 'give', 'water', 'tea', 'sit', 'fix', 'walk', 'dance'];

export interface Parent {
  /** Feet at 0, facing +z; the caller sets its position and rotation and adds it to the scene. */
  readonly object: THREE.Object3D;
  /** The right hand: a cup, a watering can or a hammer hangs here. */
  readonly hand: THREE.Object3D;
  /** The top of the head over the feet, metres: a sign or a speech cloud goes above. */
  readonly height: number;
  /** Plays a clip; with `once` it resolves at the clip's end, without it at once (the clip loops). */
  play(clip: ParentClip, opts?: { once?: boolean }): Promise<void>;
  update(dt: number): void;
}

export const MOM_HEIGHT = 1.72, DAD_HEIGHT = 1.82;
/** The seat height 'sit' is posed for, metres over the ground under the figure. */
export const SEAT_HEIGHT = 0.45;

function standIn(height: number, colour: 'rose' | 'sky'): Parent {
  const object = new THREE.Group(), body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, height - 0.65, 4, 12), mat.cloth());
  body.position.y = (height - 0.25) / 2; object.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat.own('cloth', colour));
  head.position.y = height - 0.13; object.add(head);
  const hand = new THREE.Object3D(); hand.position.set(-0.3, height * 0.5, 0.05); object.add(hand);
  object.name = 'parent';
  return { object, hand, height, play: () => Promise.resolve(), update: () => {} };
}

export async function loadParents(): Promise<{ mom: Parent; dad: Parent }> {
  return { mom: standIn(MOM_HEIGHT, 'rose'), dad: standIn(DAD_HEIGHT, 'sky') };
}
