import { describe, expect, it } from 'vitest';
import { STEP_AWAY, createParting } from './parting';

const npc = { x: 10, z: 5 };

describe('a goodbye', () => {
  it('walks her once, straight away from the resident', () => {
    const p = createParting();
    p.part(npc);
    const to = p.walk(11.2, 6.6)!;
    expect(Math.hypot(to.x - 11.2, to.z - 6.6)).toBeCloseTo(STEP_AWAY);
    expect(Math.hypot(to.x - npc.x, to.z - npc.z)).toBeCloseTo(2 + STEP_AWAY);
    expect(p.walk(11.2, 6.6)).toBeNull();
  });

  it('keeps its button away until she has left its reach, walk or no walk', () => {
    const p = createParting();
    p.part(npc);
    p.drop();
    expect(p.walk(11, 5)).toBeNull();
    expect(p.waits(npc, 3, 11, 5)).toBe(true);
    expect(p.waits(npc, 3, 13.5, 5)).toBe(false);   // out
    expect(p.waits(npc, 3, 11, 5)).toBe(false);     // and back
    expect(p.any).toBe(false);
  });

  it('is of that resident alone', () => {
    const p = createParting();
    p.part(npc);
    expect(p.waits({ x: 10, z: 5 }, 3, 11, 5)).toBe(false);
  });
});
