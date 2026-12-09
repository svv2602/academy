/**
 * The cat's words of the time of day (./daytime-words.ts): once a night, once a morning, at a quiet moment while it
 * lasts; written in the save when said; nothing with «always the day» or a pinned hour (?debug) unless let.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { daytimeSaidOf, type Save } from '../core/save';
import { MORNING_WORD, NIGHT_WORD, createDaytimeWords, daytimeWordsState, dueWord, nightOf } from './daytime-words';

const at = (s: string) => new Date(s);
const NIGHT = { night: 1, dawn: 0 }, MORNING = { night: 0, dawn: 1 }, DAY = { night: 0, dawn: 0 };

describe('which word is due', () => {
  it('the night is named by its evening: after midnight it is still the night of the day before', () => {
    expect(nightOf(at('2026-12-09T22:00'))).toBe('2026-12-09');
    expect(nightOf(at('2026-12-10T02:30'))).toBe('2026-12-09');
    expect(nightOf(at('2026-12-10T13:00'))).toBe('2026-12-10');
  });
  it('the yawn once a night, the good morning once a day, nothing by day or in a half of the night', () => {
    expect(dueWord(NIGHT, undefined, at('2026-12-09T22:00'))).toBe(NIGHT_WORD);
    expect(dueWord(NIGHT, { night: '2026-12-09' }, at('2026-12-10T01:00'))).toBe(null);
    expect(dueWord(NIGHT, { night: '2026-12-08' }, at('2026-12-09T22:00'))).toBe(NIGHT_WORD);
    expect(dueWord(MORNING, { night: '2026-12-09' }, at('2026-12-10T07:00'))).toBe(MORNING_WORD);
    expect(dueWord(MORNING, { morning: '2026-12-10' }, at('2026-12-10T07:30'))).toBe(null);
    expect(dueWord(DAY, undefined, at('2026-12-10T12:00'))).toBe(null);
    expect(dueWord({ night: 0.5, dawn: 0 }, undefined, at('2026-12-10T20:30'))).toBe(null);
  });
  it('the save reads only days: anything else is dropped', () => {
    expect(daytimeSaidOf({ night: '2026-12-09', morning: 'soon' })).toEqual({ night: '2026-12-09' });
    expect(daytimeSaidOf('x')).toEqual({});
  });
});

function host() {
  const asked: { key: string; still?: () => boolean; then?: (said: boolean) => void }[] = [];
  let writes = 0;
  const g = {
    save: {} as Save,
    persist: () => { writes++; },
    speech: { later: (key: string, _hold?: number, o?: { still?: () => boolean; then?: (said: boolean) => void }) => { asked.push({ key, ...o }); } },
  };
  return { g, asked, writes: () => writes };
}

describe('asking the cat', () => {
  afterEach(() => { daytimeWordsState.let = false; });
  it('asks once while it waits; said - the night is written and it is not asked again that night', () => {
    const h = host(), phase = { ...NIGHT }, w = createDaytimeWords(h.g, () => at('2026-12-09T22:00'));
    w.tick(phase, null, false); w.tick(phase, null, false);
    expect(h.asked.map((a) => a.key)).toEqual([NIGHT_WORD]);
    expect(h.asked[0].still!()).toBe(true);
    h.asked[0].then!(true);
    expect(h.g.save.daytimeSaid).toEqual({ night: '2026-12-09' }); expect(h.writes()).toBe(1);
    w.tick(phase, null, false);
    expect(h.asked.length).toBe(1);
  });
  it('the night over before a quiet moment: unsaid, nothing written, asked again the next night', () => {
    const h = host(), phase = { ...NIGHT }, w = createDaytimeWords(h.g, () => at('2026-12-09T22:00'));
    w.tick(phase, null, false);
    phase.night = 0;
    expect(h.asked[0].still!()).toBe(false);
    h.asked[0].then!(false);
    expect(h.g.save.daytimeSaid).toBeUndefined();
    phase.night = 1; w.tick(phase, null, false);
    expect(h.asked.length).toBe(2);
  });
  it('the good morning keeps the night said', () => {
    const h = host(), w = createDaytimeWords(h.g, () => at('2026-12-10T07:00'));
    h.g.save.daytimeSaid = { night: '2026-12-09' };
    w.tick({ ...MORNING }, null, false);
    h.asked[0].then!(true);
    expect(h.g.save.daytimeSaid).toEqual({ night: '2026-12-09', morning: '2026-12-10' });
  });
  it('nothing with «always the day»; nothing at a pinned hour (?debug) unless the walkthrough lets it', () => {
    const h = host(), w = createDaytimeWords(h.g, () => at('2026-12-09T22:00'));
    w.tick({ ...NIGHT }, null, true); w.tick({ ...NIGHT }, 22, false);
    expect(h.asked.length).toBe(0);
    daytimeWordsState.let = true;
    w.tick({ ...NIGHT }, 22, false);
    expect(h.asked.length).toBe(1);
  });
});
