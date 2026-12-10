/**
 * Marks that make a bird a kind one knows (the review of the residents' looks, 2026-12-10): a throat patch of a colour,
 * a forked tail and a beak of its own - a swallow's, on the static bird of the creatures. All one mesh painted by its vertices: +1 draw
 * call (and -1 for the model's beak it hides). The places are the model's own (the node `parent` of its meshes), from the data of the resident
 * (src/worlds/residents.ts): no resident's name here.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paint } from './regalia';

export interface BirdMarks {
  /** The throat patch: its middle in the model's metres, its radius, its colour. */
  throat: { at: readonly [number, number, number]; r: number; colour: string };
  /** The forked tail: where its two blades start, how long, how far apart their tips, its colour. */
  tail: { at: readonly [number, number, number]; len: number; spread: number; colour: string };
  /** A beak of its own in place of the model's (whose material is `hide`): its base, length, radius, colour. */
  beak?: { hide: string; at: readonly [number, number, number]; len: number; r: number; colour: string };
}

/** The marks as one geometry at the model's origin (its axes: up +y, the beak to +z). */
export function birdMarksGeometry(m: BirdMarks): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const t = m.throat;
  parts.push(paint(new THREE.SphereGeometry(t.r, 8, 6).scale(1, 0.9, 0.45).translate(t.at[0], t.at[1], t.at[2]), t.colour));
  const k = m.tail;
  for (const sx of [-1, 1]) {
    // a thin blade back and a little down, its tip out to the side: the fork
    const blade = new THREE.ConeGeometry(k.len * 0.2, k.len, 4).scale(1, 1, 0.3).translate(0, k.len / 2, 0);
    const dir = new THREE.Vector3(sx * k.spread / 2, -k.len * 0.25, -k.len).normalize();
    blade.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    parts.push(paint(blade.translate(k.at[0], k.at[1], k.at[2]), k.colour));
  }
  if (m.beak) {
    const b = m.beak;
    parts.push(paint(new THREE.ConeGeometry(b.r, b.len, 6).translate(0, b.len / 2, 0).rotateX(Math.PI / 2).translate(b.at[0], b.at[1], b.at[2]), b.colour));
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Puts the marks on `model` beside its first mesh (in that mesh's parent's space); returns the mesh. */
export function wearBirdMarks(model: THREE.Object3D, m: BirdMarks): THREE.Mesh {
  let host: THREE.Object3D = model;
  model.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    if (host === model && o.parent) host = o.parent;
    if (m.beak && ([(o as THREE.Mesh).material].flat() as THREE.Material[]).some((x) => x.name === m.beak!.hide)) o.visible = false;
  });
  const mesh = new THREE.Mesh(birdMarksGeometry(m), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));
  mesh.name = 'bird-marks';
  host.add(mesh);
  return mesh;
}
