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
import { AIRSHIP, BALLOON_COLOURS, GRANDPA_CLIPS, balloonOf, buildAirship, paintBalloon } from './grandpa-figure';

const hull = () => new THREE.BoxGeometry(0.8, AIRSHIP.hullH, 2).translate(0, AIRSHIP.hullH / 2, 0);
const colourOf = (g: THREE.Group) => ((g.getObjectByName('grandpa-airship-balloon') as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString();

describe('the airship of Pip\'s grandpa', () => {
  it('a colour for every balloon she may choose; hers, else blue (4а)', () => {
    expect(Object.keys(BALLOON_COLOURS).sort()).toEqual([...BALLOONS].sort());
    const s = defaultSave();
    expect(balloonOf(s)).toBe('blue');
    s.pip.balloon = 'pink';
    expect(balloonOf(s)).toBe('pink');
    (s.pip as { balloon?: string }).balloon = 'gold';
    expect(balloonOf(s)).toBe('blue');
  });

  it('the hull, the balloon high over it and four ropes between; the balloon repainted at once', () => {
    const a = buildAirship(hull(), 'blue');
    expect(a.children.map((c) => c.name)).toEqual(['grandpa-airship-hull', 'grandpa-airship-balloon', 'grandpa-airship-ropes']);
    const balloon = a.getObjectByName('grandpa-airship-balloon')!;
    expect(balloon.position.y - AIRSHIP.balloonR).toBeGreaterThan(AIRSHIP.hullH);
    const ropes = (a.getObjectByName('grandpa-airship-ropes') as THREE.Mesh).geometry;
    ropes.computeBoundingBox();
    expect(ropes.boundingBox!.min.y).toBeLessThan(AIRSHIP.hullH);
    expect(ropes.boundingBox!.max.y).toBeLessThan(balloon.position.y);
    expect(colourOf(a)).toBe(new THREE.Color(BALLOON_COLOURS.blue).getHexString());
    paintBalloon(a, 'yellow');
    expect(colourOf(a)).toBe(new THREE.Color(BALLOON_COLOURS.yellow).getHexString());
  });

  it('his clips are the six of his rig, and the model shipped has them all', () => {
    expect([...GRANDPA_CLIPS]).toEqual(['Idle', 'Walk', 'Talk', 'Yes', 'Wave', 'Salute']);
    const glb = readFileSync(join(__dirname, '../../public/models/pip/grandpa.glb'));
    const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as { animations: { name: string }[] };
    expect(json.animations.map((a) => a.name.split('|').pop()).sort()).toEqual([...GRANDPA_CLIPS].sort());
  });
});
