// @vitest-environment happy-dom
/**
 * The things of Chirika's letters (PLAY-51, ./letter.ts): drawn in the one mesh of the white clouds - the flags and the
 * envelope come and go in it, the clouds stay; the mailboxes stand on their islands off the bridges' ways.
 */
import { describe, expect, it } from 'vitest';
import { whiteCloudsGeometry } from './en-places';
import { islandAt } from './terrain';
import { ENVELOPE, MAILBOXES, letterGeometry } from './letter';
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
});
