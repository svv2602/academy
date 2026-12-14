import { describe, expect, it } from 'vitest';
import { lipOff } from './hero-face';

describe('the shape of her lips', () => {
  it('lies round the line of her smile, the lower lip the fuller, and ends before the corners', () => {
    const x = 0.003, line = 0.6932;
    expect(lipOff(x, line)).toBe(0);
    expect(lipOff(x, line + 0.004)).toBeLessThan(1);
    expect(lipOff(x, line - 0.008)).toBeLessThan(1);
    expect(lipOff(x, line + 0.008)).toBeGreaterThan(1);
    expect(lipOff(x, line - 0.011)).toBeGreaterThan(1);
    expect(lipOff(x + 0.026, line + 0.008)).toBeGreaterThan(1);
  });
  it('dips in the middle of the upper lip', () => {
    expect(lipOff(0.003, 0.6985)).toBeGreaterThan(lipOff(0.003 + 0.008, 0.6985 + 0.0007));
  });
});
