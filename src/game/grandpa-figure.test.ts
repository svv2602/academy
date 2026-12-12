/**
 * The figures of Pip's grandpa and his airship (WORLD-28): the balloon of her colour (blue unless she chose), the
 * airship's parts and their place over the hull.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { BALLOONS } from '../s2/types';
import { AIRSHIP, BALLOON_COLOURS, GRANDPA_CLIPS, balloonOf, buildAirship, paintBalloon, removeAirship } from './grandpa-figure';

const hull = () => {
  const g = new THREE.BoxGeometry(0.8, AIRSHIP.hullH, 2).translate(0, AIRSHIP.hullH / 2, 0);
  const col = new Float32Array(g.getAttribute('position').count * 3).fill(0.5);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
};
const body = (g: THREE.Group) => g.getObjectByName('grandpa-airship-body') as THREE.Mesh;
/** The colours of the balloon's vertices, as hex: one colour if it is painted whole. */
const colourOf = (g: THREE.Group) => {
  const m = body(g), [first, count] = m.userData.balloon as [number, number], col = m.geometry.getAttribute('color');
  return [...new Set(Array.from({ length: count }, (_, k) => new THREE.Color(col.getX(first + k), col.getY(first + k), col.getZ(first + k)).getHexString()))];
};

describe('the airship of Pip\'s grandpa', () => {
  it('removed: out of the scene, its own geometry and material freed (it is made anew at every entry of a world)', () => {
    const scene = new THREE.Scene(), ship = buildAirship(hull(), BALLOONS[0]), freed: string[] = [];
    const body = ship.getObjectByName('grandpa-airship-body') as THREE.Mesh;
    body.geometry.addEventListener('dispose', () => freed.push('geometry'));
    (body.material as THREE.Material).addEventListener('dispose', () => freed.push('material'));
    scene.add(ship);
    removeAirship(scene, ship);
    expect(scene.children).toHaveLength(0);
    expect(freed.sort()).toEqual(['geometry', 'material']);
  });

  it('a colour for every balloon she may choose; hers, else blue (4а)', () => {
    expect(Object.keys(BALLOON_COLOURS).sort()).toEqual([...BALLOONS].sort());
    const s = defaultSave();
    expect(balloonOf(s)).toBe('blue');
    s.pip.balloon = 'pink';
    expect(balloonOf(s)).toBe('pink');
    (s.pip as { balloon?: string }).balloon = 'gold';
    expect(balloonOf(s)).toBe('blue');
  });

  it('the hull, the balloon high over it and four ropes between: one mesh, one draw call; the balloon repainted at once', () => {
    const h = hull();
    const a = buildAirship(h, 'blue');
    const meshes: THREE.Mesh[] = [];
    a.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    expect(meshes.map((m) => m.name), 'the sky\'s frame has no room for more (tools/sky-grey.mjs --budget)').toEqual(['grandpa-airship-body']);
    const m = meshes[0];
    expect(m.castShadow).toBe(true);
    expect((m.material as THREE.MeshStandardMaterial).vertexColors).toBe(true);
    // the balloon's vertices lie high over the hull; the ropes' (after them) go from the deck up to it
    const pos = m.geometry.getAttribute('position'), [first, count] = m.userData.balloon as [number, number];
    expect(first).toBe(h.getAttribute('position').count);
    const ys = (from: number, n: number) => Array.from({ length: n }, (_, k) => pos.getY(from + k));
    expect(Math.min(...ys(first, count))).toBeGreaterThan(AIRSHIP.hullH);
    const ropes = ys(first + count, pos.count - first - count);
    expect(ropes.length).toBeGreaterThan(0);
    expect(Math.min(...ropes)).toBeLessThan(AIRSHIP.hullH);
    expect(Math.max(...ropes)).toBeLessThan(AIRSHIP.balloonY);
    // the hull keeps its own colours
    expect(m.geometry.getAttribute('color').getX(0)).toBeCloseTo(0.5);
    expect(colourOf(a)).toEqual([new THREE.Color(BALLOON_COLOURS.blue).getHexString()]);
    paintBalloon(a, 'yellow');
    expect(colourOf(a)).toEqual([new THREE.Color(BALLOON_COLOURS.yellow).getHexString()]);
    expect(m.geometry.getAttribute('color').getX(0), 'the hull is not repainted').toBeCloseTo(0.5);
    for (const b of BALLOONS) expect(colourOf(buildAirship(hull(), b))).toEqual([new THREE.Color(BALLOON_COLOURS[b]).getHexString()]);
  });

  it('his clips are the six of his rig, and the model shipped has them all', () => {
    expect([...GRANDPA_CLIPS]).toEqual(['Idle', 'Walk', 'Talk', 'Yes', 'Wave', 'Salute']);
    const glb = readFileSync(join(__dirname, '../../public/models/pip/grandpa.glb'));
    const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as { animations: { name: string }[] };
    expect(json.animations.map((a) => a.name.split('|').pop()).sort()).toEqual([...GRANDPA_CLIPS].sort());
  });
});
