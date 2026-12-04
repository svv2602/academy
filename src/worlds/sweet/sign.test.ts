// Imbir's sign (./sign.ts, PLAY-46): when it is asked, when it is remarked; his chain stays as it was (B7).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import { markTold, setMark } from '../../game/marks';
import type { WorldScope } from '../../game/scope';
import { HOUSE_STEP } from './house';
import { CHANGE_AT, POT_AT, POT_FLOWER, SIGNS, SIGN_AT, SIGN_MARK, SIGN_SIZE, createSign, potGeometry, seenDue, signDue, signGeometry } from './sign';
import { HOUSE, HOUSE_DOOR, HOUSE_FACADE } from './layout';
import { colliders } from './terrain';
import { strings } from './strings';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const STEPS = 4;

describe('Imbir\'s sign', () => {
  it('is asked only once his whole chain is done, and only till a sign is picked', () => {
    const ws = defaultWorld();
    for (const n of [0, 1, 2, 3]) { ws.quests.imbir = n; expect(signDue(ws, STEPS)).toBe(false); }
    ws.quests.imbir = STEPS;
    expect(signDue(ws, STEPS)).toBe(true);
    setMark(ws, SIGN_MARK, 'heart', '2026-12-03');
    expect(signDue(ws, STEPS)).toBe(false);
  });

  it('a mark that is no sign (damaged, or of another value) asks again', () => {
    const ws = defaultWorld();
    ws.quests.imbir = STEPS;
    setMark(ws, SIGN_MARK, 'moon', '2026-12-03');
    expect(signDue(ws, STEPS)).toBe(true);
  });

  it('a sign picked on an earlier visit is remarked once; changed, it is remarked again', () => {
    const ws = defaultWorld();
    expect(seenDue(ws)).toBe(false);
    setMark(ws, SIGN_MARK, 'star', '2026-12-03');
    expect(seenDue(ws)).toBe(true);
    markTold(ws, SIGN_MARK);
    expect(seenDue(ws)).toBe(false);
    setMark(ws, SIGN_MARK, 'heart', '2026-12-04');
    expect(seenDue(ws)).toBe(true);
  });

  it('its button stands out of the reach of the door\'s (the room\'s 2.2 m round the door), the sign on the gable', () => {
    expect(Math.hypot(CHANGE_AT.x - HOUSE_DOOR.x, CHANGE_AT.z - HOUSE_DOOR.z)).toBeGreaterThan(2.2 + 1);
    expect(SIGN_AT.up - SIGN_SIZE / 2).toBeGreaterThan(1.3);        // over the door (1.36 m high) but for its icing
  });

  it('his chain is the one it was (B7): count, pattern, the house, the ruby', () => {
    const src = readFileSync(join(__dirname, 'index.ts'), 'utf8');
    expect(src).toContain("{ id: 'imbir', emoji: '🍪', x: ZONES.town.x - 2.5, z: ZONES.town.z - 1, heading: 1.3, steps: ['count', 'pattern', HOUSE_STEP, 'part'],");
    expect(HOUSE_STEP).toBe('gingerhouse');
  });

  it('the two signs and the button are words of the card, in both languages; his two lines are spoken', () => {
    expect([...SIGNS]).toEqual(['star', 'heart']);
    for (const k of ['sweet_sign', 'sweet_sign_star', 'sweet_sign_heart', 'imbir_sign_ask', 'imbir_sign_seen'] as const) {
      expect(strings.table.uk[k], k).toBeTruthy();
      expect(strings.table.ru[k], k).toBeTruthy();
    }
    expect(Object.keys(strings.spoken)).toEqual(expect.arrayContaining(['imbir_sign_ask', 'imbir_sign_seen']));
    expect(Object.keys(strings.spoken)).not.toContain('sweet_sign');
  });
});

describe('the pot with a flower by the house with a sign (PLAY-62)', () => {
  const box = (geo: THREE.BufferGeometry) => { geo.computeBoundingBox(); return geo.boundingBox!; };
  const colours = (geo: THREE.BufferGeometry) => {
    const c = geo.getAttribute('color'), out = new Set<string>();
    for (let i = 0; i < c.count; i++) out.add(new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString());
    return out;
  };

  it('stands on its foot, about a metre tall; its flower is the colour of the sign', () => {
    for (const kind of SIGNS) {
      const geo = potGeometry(kind), b = box(geo);
      expect(b.min.y).toBeCloseTo(0, 5);
      expect(b.max.y).toBeGreaterThan(0.85);
      expect(b.max.y).toBeLessThan(1.15);
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThan(POT_AT.r);   // its obstacle round it
      const other = SIGNS.find((k) => k !== kind)!;
      expect(colours(geo)).toContain(new THREE.Color(POT_FLOWER[kind].petals).getHexString());
      expect(colours(geo)).not.toContain(new THREE.Color(POT_FLOWER[other].petals).getHexString());
      geo.dispose();
    }
  });

  it('in the sign\'s mesh, turned as the sign is, it stands at its place on the ground', () => {
    const ground = 5, at = new THREE.Vector3(SIGN_AT.x, ground + SIGN_AT.up, SIGN_AT.z);
    const bare = signGeometry('heart'), pot = potGeometry('heart');
    const both = signGeometry('heart', { x: POT_AT.x - at.x, y: ground - at.y, z: POT_AT.z - at.z });
    const n0 = bare.getAttribute('position').count, n = both.getAttribute('position').count;
    expect(n).toBe(n0 + pot.getAttribute('position').count);
    // the mesh as createSign places it: at the sign's middle, turned its face toward +x
    const mesh = new THREE.Mesh(both);
    mesh.position.copy(at); mesh.rotation.y = Math.PI / 2; mesh.updateMatrixWorld();
    const p = new THREE.Vector3(), lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = n0; i < n; i++) { p.fromBufferAttribute(both.getAttribute('position'), i).applyMatrix4(mesh.matrixWorld); lo.min(p); hi.max(p); }
    expect((lo.x + hi.x) / 2).toBeCloseTo(POT_AT.x, 1);
    expect((lo.z + hi.z) / 2).toBeCloseTo(POT_AT.z, 1);
    expect(lo.y).toBeCloseTo(ground, 5);
    expect(hi.y).toBeLessThan(at.y - SIGN_SIZE / 2);                   // under the sign on the gable
    // the sign's own part is the one it was
    expect([...(both.getAttribute('position').array as Float32Array).slice(0, n0 * 3)]).toEqual([...(bare.getAttribute('position').array as Float32Array)]);
    for (const g of [bare, pot, both]) g.dispose();
  });

  it('stands before the front past the door\'s edge, away from the button «Вивіска» and clear of the door\'s place', () => {
    expect(POT_AT.x).toBeGreaterThan(HOUSE_FACADE.x + 0.1);                // before the door (0.1 m before the front)
    expect(HOUSE.z - POT_AT.z - POT_AT.r).toBeGreaterThan(1.5);            // past the door's arch (1.05 + 0.45 from the middle)
    expect(CHANGE_AT.z).toBeGreaterThan(HOUSE.z);                          // the button at the other side
    expect(Math.hypot(POT_AT.x - HOUSE_DOOR.x, POT_AT.z - HOUSE_DOOR.z)).toBeGreaterThan(POT_AT.r + 1);
  });

  const build = (picked: 'star' | 'heart' | null) => {
    colliders.length = 0;
    const ws = defaultWorld();
    ws.quests.imbir = STEPS;
    if (picked) setMark(ws, SIGN_MARK, picked, '2026-12-03');
    const scene = new THREE.Scene();
    const g = { scene, groundY: () => 0, hero: { root: { position: new THREE.Vector3() } } } as unknown as Game;
    const scope = { own: () => {} } as unknown as WorldScope;
    const sign = createSign({ g, ws, steps: STEPS, imbir: { pos: new THREE.Vector3(HOUSE_DOOR.x + 4, 0, HOUSE_DOOR.z) } }, scope);
    return { sign, meshes: scene.children.filter((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh[], obstacles: [...colliders] };
  };

  it('a world built with a sign picked before: the pot in the one mesh of the sign, and an obstacle round it', () => {
    const { sign, meshes, obstacles } = build('star');
    expect(meshes.map((m) => m.name)).toEqual(['imbir-sign-star']);
    expect(meshes[0].geometry.getAttribute('position').count).toBe(signGeometry('star').getAttribute('position').count + potGeometry('star').getAttribute('position').count);
    expect(obstacles).toEqual([{ x: POT_AT.x, z: POT_AT.z, r: POT_AT.r }]);
    expect(sign.debug.state().pot).toBe(true);
  });

  it('no sign picked yet: no pot, no obstacle, no mesh', () => {
    const { sign, meshes, obstacles } = build(null);
    expect([meshes.length, obstacles.length, sign.debug.state().pot]).toEqual([0, 0, false]);
  });
});
