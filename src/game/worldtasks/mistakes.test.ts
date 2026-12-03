/**
 * The deliberate mistakes the walkthrough makes on each task in the world (WorldTaskShow.mistakes, tools/world-pass.mjs
 * step b): three, so every rung of the hint is seen (LEARN-10: three mistakes in every kind of task). A kind may ask for
 * fewer only with its reason here - the list of exceptions; a new `mistakes:` under three without its row fails.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { WALK_MISTAKES } from './bridge';

/** The kinds that ask for fewer than three, by their file: how many and why. */
const FEWER: Readonly<Record<string, { n: number; why: string }>> = {
  'src/worlds/sweet/scales-free.ts': { n: 0, why: 'the free scales of the Sweet Land have no right answer: no mistake can be made (PLAY-47)' },
};

/** Every `mistakes: <value>` of a show in the sources (src/game/worldtasks, src/worlds), by file, its value read. */
function declared(): { file: string; value: string }[] {
  const root = join(__dirname, '../../..'), out: { file: string; value: string }[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.ts$/.test(f) && !/\.test\.ts$/.test(f)) for (const m of readFileSync(p, 'utf8').matchAll(/\bmistakes: ([A-Z_]+|\d+)/g)) out.push({ file: relative(root, p), value: m[1] });
    }
  };
  walk(join(root, 'src/game/worldtasks')); walk(join(root, 'src/worlds'));
  return out;
}
const valueOf = (v: string) => (v === 'WALK_MISTAKES' ? WALK_MISTAKES : Number(v));

describe('the deliberate mistakes on a task in the world (LEARN-10)', () => {
  it('three, unless the kind is in the list of exceptions with its reason', () => {
    const fewer = declared().filter((d) => valueOf(d.value) < 3);
    expect(fewer.map((d) => `${d.file}: ${valueOf(d.value)}`).sort()).toEqual(Object.entries(FEWER).map(([f, e]) => `${f}: ${e.n}`).sort());
    for (const e of Object.values(FEWER)) expect(e.why.length).toBeGreaterThan(20);
  });

  it('a value it does not know is not a number of mistakes it can read', () => {
    for (const d of declared()) expect(Number.isNaN(valueOf(d.value)), `${d.file}: mistakes: ${d.value}`).toBe(false);
  });
});
