/** The words of the view "update" of the parents' section (src/ui/update-view.ts): every state of the updater. */
import { describe, expect, it } from 'vitest';
import type { UpdateInfo } from '../core/update';
import { setLang } from './strings';
import { clock, scriptMark, updateDiag, updateWords } from './update-view';

const base: UpdateInfo = { can: true, state: 'none', checking: false, last: null, own: 'index-A.js', served: 'index-A.js', waiting: false, installing: false, back: null };
const at = () => '21:40';
const words = (i: Partial<UpdateInfo>) => { const w = updateWords({ ...base, ...i }, at); return [w.say, w.label, w.action, w.enabled, w.due]; };

describe('the view "update": what is said and what the button does', () => {
  it('nothing new known: "check", and what the last asking gave with its time', () => {
    setLang('uk');
    expect(words({})).toEqual(['від запуску ще не перевіряли', 'Перевірити оновлення', 'check', true, false]);
    expect(words({ last: { at: 1, result: 'latest' } })[0]).toBe('перевірено о 21:40 — версія остання');
    expect(words({ last: { at: 1, result: 'offline' } })[0]).toBe('перевірено о 21:40 — немає мережі');
    expect(words({ last: { at: 1, result: 'failed' } })[0]).toBe('перевірено о 21:40 — не вдалося — спробуйте ще раз');
    expect(words({ last: { at: 1, result: 'found' } })[0]).toBe('перевірено о 21:40 — знайдено нову версію');
  });

  it('asking, or a new version downloading: the button has nothing to press for', () => {
    setLang('uk');
    expect(words({ checking: true })).toEqual(['перевіряю…', 'Перевірити оновлення', 'check', false, false]);
    expect(words({ state: 'downloading', installing: true, last: { at: 1, result: 'found' } })).toEqual(['завантажується оновлення', 'Перевірити оновлення', 'check', false, false]);
  });

  it('a new version can be switched on - it waits, or the page differs from its worker: "update now", pressable even while the site is asked', () => {
    setLang('uk');
    expect(words({ state: 'ready', waiting: true })).toEqual(['нова версія готова', 'Оновити зараз', 'apply', true, true]);
    expect(words({ state: 'differs', served: 'index-B.js' })).toEqual(['є нова версія', 'Оновити зараз', 'apply', true, true]);
    expect(words({ state: 'ready', checking: true }).slice(1)).toEqual(['Оновити зараз', 'apply', true, true]);
  });

  it('in Russian too', () => {
    setLang('ru');
    expect(words({ last: { at: 1, result: 'latest' } })).toEqual(['проверено в 21:40 — версия последняя', 'Проверить обновление', 'check', true, false]);
    expect(words({ state: 'ready' }).slice(0, 2)).toEqual(['новая версия готова', 'Обновить сейчас']);
    setLang('uk');
  });

  it('the lines of diagnosis name the build, the page\'s script, its worker\'s, what waits or downloads - then the last asking and the last return', () => {
    setLang('uk');
    expect(updateDiag({ ...base, served: 'index-B.js', waiting: true }, 'abc1234', at)).toEqual([
      'версія abc1234 · сторінка A · воркер B · чекає + · завантажується −',
      'перевірка: — · повернення: —',
    ]);
    expect(updateDiag({ ...base, own: null, served: null, installing: true, last: { at: 1, result: 'failed' }, back: { at: 2, hiddenMs: 45 * 60_000 + 59_000, did: 'busy' } }, 'abc1234', at)).toEqual([
      'версія abc1234 · сторінка — · воркер — · чекає − · завантажується +',
      'перевірка: 21:40 помилка · повернення: 21:40, 45 хв, зайнято',
    ]);
    setLang('ru');
    expect(updateDiag({ ...base, last: { at: 1, result: 'latest' }, back: { at: 2, hiddenMs: 26 * 3600_000, did: 'taken' } }, 'abc1234', at)[1])
      .toBe('проверка: 21:40 последняя · возврат: 21:40, 26 ч, обновление');
    setLang('uk');
  });

  it('every outcome of an asking and of a return has its short word, in both languages', () => {
    const words = (lang: 'uk' | 'ru') => {
      setLang(lang);
      return [
        ...(['latest', 'found', 'offline', 'failed'] as const).map((result) => updateDiag({ ...base, last: { at: 1, result } }, 'c', at)[1]),
        ...(['short', 'start', 'asking', 'nothing', 'busy', 'other-page', 'taken'] as const).map((did) => updateDiag({ ...base, back: { at: 1, hiddenMs: 0, did } }, 'c', at)[1]),
      ];
    };
    const uk = words('uk'), ru = words('ru');
    setLang('uk');
    for (const list of [uk, ru]) {
      expect(new Set(list).size).toBe(list.length);
      for (const line of list) expect(line).not.toMatch(/p_upd_|undefined/);
    }
  });

  it('the lines can be read out from a phone: short, and nothing in them but marks of the build, times and the list\'s own words', () => {
    setLang('uk');
    const longest = updateDiag({ ...base, own: 'index-B3xK9a_Q.js', served: 'index-Zz0_9a-Q.js', waiting: true, installing: true,
      last: { at: 1, result: 'offline' }, back: { at: 2, hiddenMs: 119 * 60_000, did: 'other-page' } }, 'abc1234', at);
    expect(longest).toEqual([
      'версія abc1234 · сторінка B3xK9a_Q · воркер Zz0_9a-Q · чекає + · завантажується +',
      'перевірка: 21:40 без мережі · повернення: 21:40, 119 хв, інше вікно',
    ]);
    for (const line of longest) expect(line.length).toBeLessThanOrEqual(90);
  });

  it('a script\'s name is read out by its mark alone', () => {
    expect(scriptMark('index-B3xK9a_Q.js')).toBe('B3xK9a_Q');
    expect(scriptMark('main.js')).toBe('main.js');
    expect(scriptMark(null)).toBe('—');
  });

  it('the time is the device\'s, HH:MM', () => {
    expect(clock(new Date(2026, 11, 1, 9, 5).getTime())).toBe('09:05');
    expect(clock(new Date(2026, 11, 1, 23, 59).getTime())).toBe('23:59');
  });
});
