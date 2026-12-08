/**
 * The shared look of a meadow (./meadow.ts, ./creatures.ts; WORLD-29): the first world and «Моя галявина» import it,
 * and it imports nothing of any world - neither their code nor their data - so a place built on it never pulls the
 * first world's chunk, and a change of the first world never changes the place by the way.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = fileURLToPath(new URL('.', import.meta.url));
const files = readdirSync(here).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
const imports = (f: string) => [...readFileSync(`${here}${f}`, 'utf8').matchAll(/^\s*(?:import|export)\b[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]);

describe('the shared look of a meadow', () => {
  it('is there: the sky (its moon and stars), the motes, the clouds, the grass, the creatures and the wicket of the glade', () => {
    expect(files.sort()).toEqual(['creatures.ts', 'meadow.ts', 'moon.ts', 'wicket.ts']);
  });

  it.each(files)('%s imports no world: only three, the core and the game (never ../../worlds/)', (f) => {
    const from = imports(f);
    // (the night sky's moon is plain numbers and GLSL: it imports nothing)
    if (f !== 'moon.ts') expect(from.length).toBeGreaterThan(0);
    for (const p of from) expect(p, `${f} imports ${p}`).toMatch(/^(three|\.\.\/\.\.\/core\/|\.\.\/(?!\.\.)|\.\/)/);
  });

  it('the first world takes its look from here, not a copy', () => {
    const fairy = (f: string) => readFileSync(`${here}../../worlds/fairy/${f}`, 'utf8');
    expect(fairy('sky.ts')).toContain("from '../../game/meadow/meadow'");
    expect(fairy('scenery.ts')).toContain("from '../../game/meadow/meadow'");
    expect(fairy('creatures.ts')).toContain("from '../../game/meadow/creatures'");
    expect(fairy('sky.ts')).not.toContain('new THREE.SphereGeometry(SKY_RADIUS');
  });
});
