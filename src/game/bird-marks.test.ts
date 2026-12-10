// A bird's marks of its kind (./bird-marks.ts): one geometry painted by its vertices, put beside the model's meshes.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { birdMarksGeometry, wearBirdMarks, type BirdMarks } from './bird-marks';

const MARKS: BirdMarks = {
  throat: { at: [0, 0.3, 0.25], r: 0.08, colour: '#c8502a' },
  tail: { at: [0, 0.1, -0.3], len: 0.3, spread: 0.4, colour: '#2f3f6a' },
};

describe('bird marks', () => {
  it('are one geometry, coloured on every vertex, the tail behind and both its blades apart', () => {
    const g = birdMarksGeometry(MARKS), pos = g.getAttribute('position');
    expect(g.getAttribute('color').count).toBe(pos.count);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.z).toBeLessThan(-0.5);
    expect(g.boundingBox!.max.x - g.boundingBox!.min.x).toBeGreaterThan(0.15);
  });
  it('hang beside the model\'s first mesh, one mesh more, with no shadow of their own', () => {
    const model = new THREE.Group(), node = new THREE.Group();
    node.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    model.add(node);
    const m = wearBirdMarks(model, MARKS);
    expect(m.parent).toBe(node);
    expect(m.castShadow).toBe(false);
  });
  it('a beak of their own hides the model\'s, whose material is named', () => {
    const model = new THREE.Group(), beak = new THREE.MeshStandardMaterial(); beak.name = 'hook';
    const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), old = new THREE.Mesh(new THREE.BoxGeometry(), beak);
    model.add(body, old);
    wearBirdMarks(model, { ...MARKS, beak: { hide: 'hook', at: [0, 0.4, 0.3], len: 0.1, r: 0.03, colour: '#2b2233' } });
    expect(old.visible).toBe(false);
    expect(body.visible).toBe(true);
  });
});
