// @vitest-environment happy-dom
/**
 * The ledge by the pier (PLAY-62, ./ledge.ts): on the pier's west edge, out of the way of the gangway, the table of the
 * map of the winds, the letter's mailbox and Pip; where she stands for it is inside the rail; its cloud thins in game
 * time as she comes and thickens as she goes; nothing of it is drawn from another island (the sky's budget of draw calls).
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

import { PIP_PLACE } from './en-places';
import { GANGWAY, ISLANDS, RAIL, WINDS_AT, ZONES } from './layout';
import { AWAY, LEDGE, OPEN_R, SHOW_R, THICK_S, THIN_S, VIEW, cloudStep, isOpen, type CloudPhase } from './ledge';
import { MAILBOXES } from './letter';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const P = ISLANDS.pier;

describe('the ledge by the pier', () => {
  it('sticks out of the west edge, under the rim; she sees it from inside the rail', () => {
    expect(LEDGE.x).toBeLessThan(P.x - P.r);
    expect(Math.abs(LEDGE.z - P.z)).toBeLessThan(0.01);
    expect(dist(VIEW, P)).toBeLessThan(P.r - RAIL);
    expect(dist(VIEW, LEDGE)).toBeLessThan(OPEN_R);
  });

  it('not on the gangway, not at the table of the winds, not at the letter\'s mailbox, not at Pip', () => {
    for (const [name, p] of [['gangway', GANGWAY], ['the table of the winds', WINDS_AT], ['the mailbox', MAILBOXES.pier], ['Pip', PIP_PLACE]] as const) {
      expect(dist(VIEW, p), name).toBeGreaterThan(5);
      expect(dist(LEDGE, p), name).toBeGreaterThan(5);
    }
  });

  it('never drawn from another island', () => {
    for (const z of ['castle', 'mills', 'dragon', 'observatory', 'far'] as const) expect(dist(ZONES[z], P), z).toBeGreaterThan(SHOW_R + 20);
  });
});

describe('its cloud, in game time', () => {
  const run = (c: { k: number; phase: CloudPhase }, s: number, at: { x: number; z: number }, may = true) => {
    for (let t = 0; t < s; t += 0.05) c = cloudStep(c, 0.05, at, may);
    return c;
  };

  it('thins in THIN_S as she comes to the edge, and stays open', () => {
    let c = run({ k: 0, phase: 'thick' }, THIN_S * 0.5, VIEW);
    expect(isOpen(c.k)).toBe(false);
    c = run(c, THIN_S * 0.6, VIEW);
    expect(c.phase).toBe('open');
    expect(isOpen(c.k)).toBe(true);
    expect(run(c, 10, VIEW).phase).toBe('open');
  });

  it('thickens in THICK_S once she has gone AWAY; never thins while the wonder may not come', () => {
    const open = run({ k: 0, phase: 'thick' }, THIN_S + 0.2, VIEW);
    const far = { x: VIEW.x + AWAY + 1, z: VIEW.z };
    expect(run(open, THICK_S + 0.2, far)).toEqual({ k: 0, phase: 'thick' });
    // between OPEN_R and AWAY it stays as it is
    const mid = { x: VIEW.x + (OPEN_R + AWAY) / 2, z: VIEW.z };
    expect(run(open, 5, mid).phase).toBe('open');
    expect(run({ k: 0, phase: 'thick' }, 5, mid).phase).toBe('thick');
    expect(run({ k: 0, phase: 'thick' }, 5, VIEW, false).phase).toBe('thick');
  });
});
