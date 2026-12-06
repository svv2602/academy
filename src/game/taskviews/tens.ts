/**
 * Numbers to 100 drawn (LEARN-44; the requirement: «Предметы на таких числах не рисуются: десяток — полоска, единица —
 * точка; на них же вторая ступень подсказки»): a ten is a strip of ten cells, a one a dot - 34 is three strips and four
 * dots. A number of 30 + 40 things would be 70 buttons; the strips keep it a picture to see at once. Nothing here is a
 * button: the shows answer by their choices, and a count is tapped on the picture as a whole (./count.ts).
 *
 * The second rung of the hint plays on these pictures (src/game/tasks/types.ts HintStep): `countTens` counts the strips
 * 10, 20, 30, then the dots on by ones; `fillTens` (across a ten, 38 + 7) moves dots into the first number's ones until
 * they make a whole ten - a new strip, 40 - and counts the rest on; `takeTens` (45 - 8) takes the ones away down to the
 * round number, breaks a strip into dots and takes the rest; `compareTens` matches the strips of two numbers, then -
 * the tens alike - the dots; `countUpTens` (30 + ? = 70) adds strips and dots up to the sum and counts what was added.
 * A number is said by its clip up to 20 (src/ui/strings.ts `tapKey`); above it the number stands on the picture only.
 * Drawn by `tens.css`.
 */
import { badge, el, wait, type PanelCtx } from './panel';
import './tens.css';

/** One number drawn: its box, its strips and its dots, in the order they are counted. */
export interface TensPic { box: HTMLElement; bars: HTMLElement[]; dots: HTMLElement[] }

/** The ms each counted strip or dot stands lit before the next, as a thing counted aloud (./panel.ts `countAloud`). */
export const TENS_STEP_MS = 750;

const bar = () => el('span', 'tn-bar');
const dot = () => el('span', 'tn-dot');

/**
 * `n` drawn as `tens` strips (its whole tens unless told: 2 strips and 14 dots is 34 too) and the rest as dots, in a
 * new `.tn` box at the end of `parent`.
 */
export function tensPic(parent: HTMLElement, n: number, tens = Math.floor(n / 10)): TensPic {
  const box = el('div', 'tn'), bars = el('span', 'tn-bars'), dots = el('span', 'tn-dots');
  const pic: TensPic = { box, bars: [], dots: [] };
  for (let i = 0; i < tens; i++) pic.bars.push(bars.appendChild(bar()));
  for (let i = 0; i < n - 10 * tens; i++) pic.dots.push(dots.appendChild(dot()));
  box.append(bars, dots);
  box.dataset.n = String(n);
  parent.appendChild(box);
  return pic;
}

/** The hint of mistake `round` is still wanted: the task is open and no newer mistake has started its own round. */
const still = (c: PanelCtx, round: number) => c.alive && c.wrongs === round;
/**
 * A count along strips and dots: each one counted glows and has the number on it, said (up to 20), then the pause of
 * the count. The number moves on with the count - the one before gives its number up: strips stand closer than a number
 * is wide, and 10, 20, 30 side by side would lie over each other. The glow stays on every one counted.
 */
function counter(c: PanelCtx) {
  let prev: HTMLElement | null = null;
  return async (e: HTMLElement, n: number) => {
    prev?.querySelector('i')?.remove();
    prev = e; badge(e, n); e.classList.add('hit'); c.hooks.number(n);
    await wait(TENS_STEP_MS);
  };
}
/** The badges of an earlier count taken off. */
const clear = (pics: readonly TensPic[]) => { for (const p of pics) for (const e of [...p.bars, ...p.dots]) { e.querySelector('i')?.remove(); e.classList.remove('hit'); } };

/** The strips of every picture counted by tens, then their dots on by ones: 10, 20, 30, 31, 32. */
export async function countTens(c: PanelCtx, pics: readonly TensPic[]) {
  const round = c.wrongs;
  clear(pics);
  const lit = counter(c);
  let n = 0;
  for (const e of pics.flatMap((p) => p.bars)) { if (!still(c, round)) return; await lit(e, n += 10); }
  for (const e of pics.flatMap((p) => p.dots)) { if (!still(c, round)) return; await lit(e, n += 1); }
}

/**
 * Across a ten (38 + 7): the first number stands as it is, its number on it; the dots of the second move one by one
 * into its ones (39, 40) - ten of them become a strip, 40 - and the rest come on, 41..45.
 */
export async function fillTens(c: PanelCtx, first: TensPic, second: TensPic) {
  const round = c.wrongs;
  clear([first, second]);
  const lit = counter(c);
  let n = 10 * first.bars.length + first.dots.length;
  const last = first.dots.at(-1) ?? first.bars.at(-1);
  if (last) await lit(last, n);                 // the first number at once: counted on from it
  const ones = first.box.querySelector<HTMLElement>('.tn-dots')!;
  for (const d of [...second.dots]) {
    if (!still(c, round)) return;
    ones.appendChild(d); first.dots.push(d); second.dots.splice(second.dots.indexOf(d), 1);
    if (first.dots.length === 10) {
      // ten ones make a ten: a new strip in their place
      const made = bar(); made.classList.add('made');
      first.box.querySelector('.tn-bars')!.appendChild(made); first.bars.push(made);
      first.dots.splice(0).forEach((x) => x.remove());
      await lit(made, n += 1);
    } else await lit(d, n += 1);
  }
}

/**
 * Across a ten (45 - 8): the ones go first, down to the round number (40); then a strip breaks into ten dots and the
 * rest of the gone ones go; what is left is counted by tens and ones.
 */
export async function takeTens(c: PanelCtx, pic: TensPic, gone: number) {
  const round = c.wrongs;
  clear([pic]);
  let left = gone;
  for (const d of [...pic.dots].reverse()) {
    if (!still(c, round) || !left) break;
    d.classList.add('away'); pic.dots.splice(pic.dots.indexOf(d), 1); left--;
    await wait(TENS_STEP_MS / 2);
  }
  if (!still(c, round)) return;
  if (left && pic.bars.length) {
    const broken = pic.bars.pop()!, ones = pic.box.querySelector<HTMLElement>('.tn-dots')!;
    broken.classList.add('away');
    const ten = Array.from({ length: 10 }, () => ones.appendChild(dot()));
    pic.dots.push(...ten);
    await wait(TENS_STEP_MS);
    for (const d of ten.slice(10 - left).reverse()) {
      if (!still(c, round)) return;
      d.classList.add('away'); pic.dots.splice(pic.dots.indexOf(d), 1);
      await wait(TENS_STEP_MS / 2);
    }
  }
  if (still(c, round)) await countTens(c, [pic]);
}

/**
 * Two numbers compared (the signs): their strips matched pair by pair; the strips of the one with more tens glow. The
 * tens alike, the dots are matched, and the dots over glow. Equal numbers leave nothing to glow.
 */
export async function compareTens(c: PanelCtx, a: TensPic, b: TensPic) {
  const round = c.wrongs;
  clear([a, b]);
  const match = async (xs: HTMLElement[], ys: HTMLElement[]) => {
    const both = Math.min(xs.length, ys.length);
    for (let k = 0; k < both; k++) { if (!still(c, round)) return; xs[k].classList.add('pair'); ys[k].classList.add('pair'); await wait(220); }
    if (still(c, round)) for (const e of [...xs.slice(both), ...ys.slice(both)]) e.classList.add('extra');
  };
  await match(a.bars, b.bars);
  if (a.bars.length === b.bars.length && still(c, round)) await match(a.dots, b.dots);
}

/**
 * Counting up (the missing addend, 30 + ? = 70, 38 + ? = 45): from the known number, its whole missing tens come one by
 * one as strips, each with its number (40, 50, 60, 70), then its missing ones as dots (39, 40, ... 45); then what came is
 * counted: the strips by tens, the dots on by ones - that many were missing. `pic` is the known number's picture; what
 * comes is marked `.up`.
 */
export async function countUpTens(c: PanelCtx, pic: TensPic, to: number) {
  const round = c.wrongs;
  clear([pic]);
  const lit = counter(c);
  let n = 10 * pic.bars.length + pic.dots.length;
  const came: TensPic = { box: pic.box, bars: [], dots: [] };
  const bars = pic.box.querySelector<HTMLElement>('.tn-bars')!, ones = pic.box.querySelector<HTMLElement>('.tn-dots')!;
  for (let k = Math.floor((to - n) / 10); k > 0; k--) {
    if (!still(c, round)) return;
    const s = bar(); s.classList.add('up'); bars.appendChild(s); came.bars.push(s);
    await lit(s, n += 10);
  }
  while (n < to) {
    if (!still(c, round)) return;
    const d = dot(); d.classList.add('up'); ones.appendChild(d); came.dots.push(d);
    await lit(d, n += 1);
  }
  if (!still(c, round)) return;
  await wait(TENS_STEP_MS);
  clear([came]);
  const again = counter(c);
  let k = 0;
  for (const e of came.bars) { if (!still(c, round)) return; await again(e, k += 10); }
  for (const e of came.dots) { if (!still(c, round)) return; await again(e, k += 1); }
}
