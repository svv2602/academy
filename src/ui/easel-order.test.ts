/** The pieces by the easel lie mixed, none opposite its own cell (the audit of 2026-12-22). */
import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { trayOrder } from './easel';

/** Every set of two cells or more out of six. */
const sets = Array.from({ length: 64 }, (_, mask) => [0, 1, 2, 3, 4, 5].filter((c) => mask & (1 << c))).filter((s) => s.length > 1);

describe('the order of the pieces by the easel', () => {
  it('holds the same pieces, none in the place of its own cell', () => {
    for (const cells of sets) for (let i = 0; i < 20; i++) {
      const order = trayOrder(cells, createRng(`${cells}:${i}`));
      expect([...order].sort((a, b) => a - b), `${cells}`).toEqual(cells);
      expect(order.filter((c, at) => c === at), `${cells} -> ${order}`).toEqual([]);
    }
  });
  it('is mixed: all six come in many orders', () => {
    const seen = new Set(Array.from({ length: 50 }, (_, i) => String(trayOrder([0, 1, 2, 3, 4, 5], createRng(`mix${i}`)))));
    expect(seen.size).toBeGreaterThan(20);
  });
  it('gives the same answer when the chance keeps missing', () => {
    expect(trayOrder([0, 1, 2], () => 0.999999).filter((c, at) => c === at)).toEqual([]);
  });
});
