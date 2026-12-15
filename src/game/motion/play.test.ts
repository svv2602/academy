import { describe, expect, it } from 'vitest';
import { holdsHeroAfterEnd } from './course';
import { RIDE_TOP } from '../../worlds/sky/ride';

describe('the frame after the answer', () => {
  it('keeps her on the floor of the game when the view has its own floor, not on the ground of the world', () => {
    expect(holdsHeroAfterEnd({ floorAt: () => RIDE_TOP }, false)).toBe(true);
    expect(holdsHeroAfterEnd({}, false)).toBe(false);
    expect(holdsHeroAfterEnd({}, true)).toBe(true);
  });
});
