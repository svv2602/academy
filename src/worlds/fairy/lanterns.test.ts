/** The feast of the lanterns at the first world's pond (./lanterns.ts): the basket's place, the flag of the book. */
import { describe, expect, it } from 'vitest';
import { LANTERNS_ALL } from '../../game/achievements';
import { BRANCH_AT, BRANCH_R, TALK_R } from './caterpillar';
import { SEEDBED } from './early-bed';
import { BASKET, LANTERNS_FLAG, SEND_R } from './lanterns';
import { EASEL, MYSTERY_SPOTS, POND } from './layout';
import { vineSpots } from './pond';
import { QUESTS, SHRINE } from './quests';
import { WATER_Y, height, pathDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the feast of the lanterns at the pond', () => {
  it('puts the basket on the dry bank, off the path, the vines, the easel, the shrine, the branch and the stars', () => {
    expect(d(BASKET, POND)).toBeGreaterThan(POND.r + 0.8);
    expect(d(BASKET, POND)).toBeLessThan(POND.r + 2);
    expect(height(BASKET.x, BASKET.z)).toBeGreaterThan(WATER_Y + 0.1);
    expect(pathDist(BASKET.x, BASKET.z)).toBeGreaterThan(SEND_R + 0.5);
    for (const v of vineSpots()) expect(d(BASKET, v)).toBeGreaterThan(1.5);
    expect(d(BASKET, EASEL)).toBeGreaterThan(SEND_R + 2);
    expect(d(BASKET, SHRINE)).toBeGreaterThan(SEND_R + 5);
    expect(d(BASKET, SEEDBED)).toBeGreaterThan(SEND_R + 2);
    expect(d(BASKET, BRANCH_AT.pond)).toBeGreaterThan(SEND_R + BRANCH_R);
    for (const m of MYSTERY_SPOTS) expect(d(BASKET, m)).toBeGreaterThan(2.5);
  });

  it('keeps the button out of every character\'s talk', () => {
    for (const q of QUESTS) expect(d(BASKET, q), q.id).toBeGreaterThan(TALK_R + SEND_R);
  });

  it('raises the flag the book reads', () => {
    expect(LANTERNS_FLAG).toBe(LANTERNS_ALL);
  });
});
