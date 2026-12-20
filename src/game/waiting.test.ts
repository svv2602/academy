import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { waitingKey } from './waiting';

const DAY = '2026-12-20';
/** A save of a game played: the first world with a request done, the problem of the day already played today. */
function played(): Save {
  const s = defaultSave();
  s.worlds = { ...s.worlds, fairy: { ...(s.worlds?.fairy ?? { quests: {} }), quests: { unicorn: 1 } } } as unknown as Save['worlds'];
  s.riddleDay = { day: DAY, id: 'x', end: 'solved' };
  s.catRace = { paid: DAY, played: true };
  return s;
}

describe('what waits for her today (src/game/waiting.ts)', () => {
  it('nothing waits: the record on a new day, nothing later the same day', () => {
    const s = played();
    expect(waitingKey(s, DAY, 'fairy', true)).toBe('wait_record');
    expect(waitingKey(s, DAY, 'fairy', false)).toBeNull();
  });

  it('the problem of the day not played comes before the record', () => {
    const s = played();
    delete s.riddleDay;
    expect(waitingKey(s, DAY, 'fairy', true)).toBe('wait_riddle');
  });

  it('the catch-up not played today, once a request of the first world is done', () => {
    const s = played();
    s.catRace = { paid: '2026-12-19', played: true };
    expect(waitingKey(s, DAY, 'fairy', false)).toBe('wait_race');
    s.worlds!.fairy!.quests = {};
    expect(waitingKey(s, DAY, 'fairy', false)).toBeNull();
  });

  it('an errand of a world done, not done today, before the letter', () => {
    const s = played();
    s.worlds = { ...s.worlds, sky: { quests: {}, final: true, marks: { letter_mills: { v: 'delivered', day: DAY } } } } as unknown as Save['worlds'];
    // the sky is done, its errand of today still to take
    expect(waitingKey(s, DAY, 'fairy', false)).toBe('wait_errand');
    s.worlds!.sky!.marks = { ...s.worlds!.sky!.marks, errand_mills: { v: 'done', day: DAY } };
    expect(waitingKey(s, DAY, 'fairy', false)).toBeNull();
    s.worlds!.sky!.marks = { ...s.worlds!.sky!.marks, errand_mills: { v: 'done', day: '2026-12-19' } };
    expect(waitingKey(s, DAY, 'fairy', false)).toBe('wait_errand');
  });

  it('a letter on the Sky Islands once the sky is done, before the catch-up', () => {
    const s = played();
    s.catRace = { paid: '2026-12-19', played: true };
    s.worlds = { ...s.worlds, sky: { quests: {}, final: true, marks: { errand_x: { v: 'done', day: DAY } } } } as unknown as Save['worlds'];
    expect(waitingKey(s, DAY, 'fairy', false)).toBe('wait_letter');
    s.worlds!.sky!.marks = { ...s.worlds!.sky!.marks, letter_mills: { v: 'delivered', day: DAY } };
    expect(waitingKey(s, DAY, 'fairy', false)).toBe('wait_race');
  });

  it('a ripe bed comes first: the garden by the Tree (not in the hub - its own word tells it) and the beds of the glade', () => {
    const s = played();
    s.worlds = { ...s.worlds, sky: { quests: {}, final: true, marks: { errand_x: { v: 'done', day: DAY } } } } as unknown as Save['worlds'];
    s.garden = { fairy: { planted: '2026-12-17', picked: 0 } };
    expect(waitingKey(s, DAY, 'fairy', false)).toBe('wait_harvest');
    expect(waitingKey(s, DAY, 'hub', false)).toBe('wait_letter');
    delete s.garden;
    (s.worlds as Record<string, unknown>).glade = { quests: {}, beds: { '1,1': { plant: 'carrot', steps: 1, day: '2026-12-19' } } };
    expect(waitingKey(s, DAY, 'hub', false)).toBe('wait_harvest');
    (s.worlds as unknown as Record<string, { beds: Record<string, { day: string }> }>).glade.beds['1,1'].day = DAY;
    expect(waitingKey(s, DAY, 'hub', false)).toBe('wait_letter');
  });
});
