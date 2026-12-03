// @vitest-environment happy-dom
/**
 * The things of Chirika's letters (PLAY-51, ./letter.ts): drawn in the one mesh of the white clouds - the flags and the
 * envelope come and go in it, the clouds stay; the mailboxes stand on their islands off the bridges' ways.
 */
import { describe, expect, it } from 'vitest';
import { whiteCloudsGeometry } from './en-places';
import { islandAt } from './terrain';
import { ENVELOPE, LETTER_HOLD, LETTER_LINES, MAILBOXES, letterGeometry, sayLetter } from './letter';
import { LETTER_ISLANDS } from './letter-rule';

const flat = () => 0;
const count = (raised: Parameters<typeof letterGeometry>[1], envelope: boolean) =>
  letterGeometry(flat, raised, envelope, whiteCloudsGeometry(flat)).getAttribute('position').count;

describe('the things of Chirika\'s letters', () => {
  it('one geometry with the white clouds: a raised flag and the envelope add to it, nothing else changes', () => {
    const none = count([], false), clouds = whiteCloudsGeometry(flat).getAttribute('position').count;
    expect(none).toBeGreaterThan(clouds);
    const one = count(['mills'], false), two = count(['mills', 'pier'], false);
    expect(one).toBeGreaterThan(none);
    expect(two - one).toBe(one - none);
    expect(count([], true)).toBeGreaterThan(none);
    const g = letterGeometry(flat, [], false, whiteCloudsGeometry(flat));
    for (const a of ['position', 'normal', 'color']) expect(g.getAttribute(a), a).toBeDefined();
  });

  it('each mailbox on its own island, the envelope on the castle island', () => {
    for (const i of LETTER_ISLANDS) expect(islandAt(MAILBOXES[i].x, MAILBOXES[i].z), i).toBe(i);
    expect(islandAt(ENVELOPE.x, ENVELOPE.z)).toBe('castle');
  });

  it('both lines of the letter hold their bubble a while: with no hold it stays until another line, and none comes', () => {
    const said: { key: string; hold: number | undefined }[] = [];
    const speech = { line: (key: string, _pri: string, hold?: number) => { said.push({ key, hold }); return Promise.resolve(); } } as never;
    for (const key of Object.values(LETTER_LINES)) void sayLetter(speech, key);
    expect(said.map((x) => x.key)).toEqual(Object.values(LETTER_LINES));
    for (const x of said) expect(x.hold, x.key).toBeGreaterThan(0);
    expect(LETTER_HOLD).toBeGreaterThanOrEqual(4000);
  });
});
