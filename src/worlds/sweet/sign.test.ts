// Imbir's sign (./sign.ts, PLAY-46): when it is asked, when it is remarked; his chain stays as it was (B7).
import { describe, expect, it } from 'vitest';
import { defaultWorld } from '../../core/save';
import { markTold, setMark } from '../../game/marks';
import { HOUSE_STEP } from './house';
import { CHANGE_AT, SIGNS, SIGN_AT, SIGN_MARK, SIGN_SIZE, seenDue, signDue } from './sign';
import { HOUSE_DOOR } from './layout';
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
