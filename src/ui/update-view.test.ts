/** The words of the view "update" of the parents' section (src/ui/update-view.ts): every state of the updater. */
import { describe, expect, it } from 'vitest';
import type { UpdateInfo } from '../core/update';
import { setLang } from './strings';
import { clock, updateDiag, updateWords } from './update-view';

const base: UpdateInfo = { can: true, state: 'none', checking: false, last: null, own: 'index-A.js', served: 'index-A.js', waiting: false, installing: false };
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

  it('the line of diagnosis names the page\'s script, its worker\'s, and what waits or downloads', () => {
    setLang('uk');
    expect(updateDiag({ ...base, served: 'index-B.js', waiting: true })).toBe('сторінка index-A.js · воркер index-B.js · чекає + · завантажується −');
    expect(updateDiag({ ...base, own: null, served: null, installing: true })).toBe('сторінка — · воркер — · чекає − · завантажується +');
  });

  it('the time is the device\'s, HH:MM', () => {
    expect(clock(new Date(2026, 11, 1, 9, 5).getTime())).toBe('09:05');
    expect(clock(new Date(2026, 11, 1, 23, 59).getTime())).toBe('23:59');
  });
});
