// @vitest-environment happy-dom
/**
 * The cauldron calls (the cauldron made more seen, the customer's word of 2026-11-28; src/game/cauldron.ts `brewable`,
 * ./cauldron-look.ts, ./index.ts `hubLeft`): with finds enough for a potion its brew glows the potion's colour, drawn
 * in the nests' call and written again in place as the call comes or goes; the cat's one word as she comes in - a new
 * world first, then a dozing arch, then the cauldron, then "the other worlds sleep".
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../../core/save';
import { knowWorlds, knownWorlds, type ArtifactWorld } from '../../game/artifacts';
import { fillExplore } from '../../game/explore';
import { addToStash } from '../../game/stash';
import { hubLeft } from './index';
import { CALL, callGeometry, paintCall } from './cauldron-look';
import { strings } from './strings';

const before = knownWorlds();
afterEach(() => knowWorlds(before));
const part = (final: boolean) => ({ quests: {}, final, starsTaken: [], flags: {}, pos: null });
const cones = { items: Array(6).fill({ kind: 'cone' }) };
const WORLDS: ArtifactWorld[] = [{ id: 'fairy', shelf: 0, secrets: ['f1', 'f2'], collect: cones }, { id: 'forest', shelf: 1, secrets: ['g1'] }, { id: 'hub' }];
const jumpFinds = (s: Save) => { addToStash(s, 'acorn', 2); addToStash(s, 'feather', 1); };

describe('the cat\'s word as she comes in to the hub (hubLeft)', () => {
  it('a new world, then a dozing arch, then the cauldron, then the other worlds asleep', () => {
    knowWorlds(WORLDS);
    const s = defaultSave(); s.worlds.fairy = part(false) as never; jumpFinds(s); s.pip.met = true;
    expect(hubLeft(s, 'entry')).toBeNull();                 // the fairies not done: something new - the shared words
    s.worlds.fairy = part(true) as never;
    expect(hubLeft(s, 'entry')).toBe('hub_doze_fairy');     // the forest's arch dozing: the way first
    fillExplore(s, WORLDS[0], 0.5); s.worlds.forest = part(true) as never;
    expect(hubLeft(s, 'entry')).toBe('hub_cauldron_call');
    expect(hubLeft(s, 'tap')).toBe('hub_cauldron_call');
    s.english = true; s.pip.met = false;                    // Pip to meet: he is new, the cauldron waits
    expect(hubLeft(s, 'entry')).not.toBe('hub_cauldron_call');
    s.pip.met = true;
    expect(hubLeft(s, 'entry')).toBe('hub_cauldron_call');
    s.stash = {};
    expect(hubLeft(s, 'entry')).toBe('hub_asleep');
  });

  it('the line in both languages, joyful', () => {
    expect(strings.table.uk.hub_cauldron_call).toBe('У котлі вистачає на зілля! Зваримо?');
    expect(strings.table.ru.hub_cauldron_call).toBeTruthy();
    expect(strings.spoken.hub_cauldron_call).toBe('joy');
  });
});

describe('the call\'s look (./cauldron-look.ts)', () => {
  it('as many vertices calling as not; calling - the potion\'s colour, glowing, the bubbles up on the brew', () => {
    const on = callGeometry('#7fe3ff'), off = callGeometry(null);
    expect(on.getAttribute('position').count).toBe(off.getAttribute('position').count);
    expect(on.getAttribute('glow').getX(0)).toBeCloseTo(CALL.glow);
    expect(off.getAttribute('glow').getX(0)).toBe(0);
    const top = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.max.y; };
    expect(top(on)).toBeGreaterThan(CALL.y);
    expect(top(off)).toBeCloseTo(CALL.y, 2);               // sunk under the disc of the brew
    expect(on.getAttribute('uv')).toBeUndefined();
  });

  it('paintCall writes the call in place in a merged geometry, the rest untouched', () => {
    const other = callGeometry(null);
    other.getAttribute('position').array.fill(7);
    const merged = mergeGeometries([other, callGeometry(null)], false)!, start = other.getAttribute('position').count;
    const version = (merged.getAttribute('glow') as THREE.BufferAttribute).version;
    paintCall(merged, start, '#7fe3ff');
    expect(merged.getAttribute('glow').getX(start)).toBeCloseTo(CALL.glow);
    expect((merged.getAttribute('glow') as THREE.BufferAttribute).version).toBeGreaterThan(version);
    expect(merged.getAttribute('position').getX(0)).toBe(7);
    const want = callGeometry('#7fe3ff').getAttribute('position');
    expect(merged.getAttribute('position').getY(start + want.count - 1)).toBeCloseTo(want.getY(want.count - 1));
    paintCall(merged, start, null);
    expect(merged.getAttribute('glow').getX(start)).toBe(0);
  });
});
