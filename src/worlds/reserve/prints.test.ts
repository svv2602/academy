import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANDS, RINK, RINK_HALF, printAt } from './layout';

describe('the reserve: where her footprints lie (src/game/hero-prints.ts)', () => {
  it('snow in the polar land but on the rink, sand in the desert, none elsewhere', () => {
    // the world's ground gives it (index.ts draws on load: read, not imported)
    expect(readFileSync(new URL('./index.ts', import.meta.url), 'utf8')).toMatch(/export const ground: WorldGround = \{[\s\S]*?\n  print: printAt,\n\};/);
    expect(printAt(LANDS.desert.x, LANDS.desert.z)).toBe('sand');
    expect(printAt(LANDS.polar.x + 6, LANDS.polar.z - 6)).toBe('snow');
    expect(printAt(RINK.x, RINK.z)).toBeNull();
    expect(printAt(RINK.x + RINK_HALF - 0.5, RINK.z)).toBeNull();
    expect(printAt(RINK.x + RINK_HALF + 0.5, RINK.z)).toBe('snow');
    for (const id of ['yard', 'forest', 'steppe', 'shore'] as const) expect(printAt(LANDS[id].x, LANDS[id].z)).toBeNull();
    expect(printAt(0, 30)).toBeNull();   // a way between the lands
  });
});
