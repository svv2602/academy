/**
 * The panel show of "sub" (ARCH-09) by the step of the world (src/game/tasks/cpa.ts): 1 and 2 - every thing coloured
 * and "− k" by the basket, the k go into it only after the answer; 3 - "Було N, k забрали" in numbers by a closed
 * basket, the things only after the answer or in a hint. From level 4 the things stand in ten frames (LEARN-04). The
 * hints count the things at every step (they open them on the step of numbers). No thing is marked as gone before the
 * answer or the counting rung of a hint: the customer's word of 2026-12-15 («ребенок не дослушивая задачу сразу
 * нажимает один» - four grey things and one bright showed the answer). Step 1 is therefore drawn as step 2.
 */
import { sub, type SubSpec } from '../tasks/sub';
import { countAloud, items, type PanelCtx } from './panel';
import { answering } from './check';
import { FRAMES_FROM, countOn, takeToTen, tenFrames } from './tenframe';
import { hintOf } from './flow';
import { cpaOf } from '../tasks/cpa';
import { basket, line, markStep, takeAway, things } from './cpa';
import { tf } from '../../ui/strings';
import { isTens } from '../tasks/tens';
import { countTens, takeTens, tensPic, type TensPic } from './tens';

/** The step a take away is drawn at: never the first, whose greyed things gave the answer away (see the head). */
const stepOf = (level: number) => Math.max(2, cpaOf(level));

export function subView(spec: SubSpec, c: PanelCtx) {
  if (isTens(spec.level)) { tensSubView(spec, c); return; }
  const st = sub.start(spec), { total, gone } = spec.body, step = stepOf(spec.level);
  markStep(c.stage, step);
  if (step === 3) line(c.stage, tf('cpa_sub', { n: total, k: gone }));
  const box = things(c.stage, step === 3);
  const list = items(box.box, spec.body.thing, spec.body.tilt);
  if (spec.level >= FRAMES_FROM || c.framed) tenFrames(box.box, list);   // c.framed: the abacus (src/game/helpers.ts)
  const taken = list.slice(total - gone);
  const after = basket(c.stage, gone, step === 3);
  // the answer given: the things (opened) and the k of them into the basket
  const pulse = answering(c, { values: spec.body.options, right: (v) => sub.answer(spec, st, v) === 'right', open: () => { box.open(); takeAway(taken); }, after, check: spec.check });
  // a hint shows the picture of the first step: the things, the ones taken greyed out
  const shown = (fn: () => void) => () => { box.open(); taken.forEach((x) => x.classList.add('gone')); fn(); };
  c.hint = hintOf(spec.hint, pulse, {
    countAloud: (step) => shown(() => { void countAloud(c, step.do === 'countAloud' && step.which === 'left' ? list.slice(0, total - gone) : list); })(),
    countOn: (step) => shown(() => { void countOn(c, step.do === 'countOn' && step.which === 'left' ? list.slice(0, total - gone) : list); })(),
    takeToTen: shown(() => { void takeToTen(c, list, total - gone); }),
  });
}

/**
 * Numbers to 100 (LEARN-44): the number as its strips of ten and dots of one (./tens.ts), the ones taken away greyed -
 * whole strips when tens go (70 - 20, 56 - 20), dots when ones go (38 - 5). Across a ten (45 - 8) the picture shows the
 * number whole and the basket "− 8": which strip breaks is the hint's to show (`takeTens`). The steps of the world as for
 * things: 2 - the basket, 3 - "Було N, k забрали" with the picture hidden until the answer or a hint.
 */
function tensSubView(spec: SubSpec, c: PanelCtx) {
  const st = sub.start(spec), { total, gone } = spec.body, step = stepOf(spec.level);
  markStep(c.stage, step);
  if (step === 3) line(c.stage, tf('cpa_sub', { n: total, k: gone }));
  const box = things(c.stage, step === 3);
  const pic = tensPic(box.box, total);
  // the part that goes: whole strips, or dots - none across a ten (a strip is to break there, in the hint)
  const across = gone % 10 !== 0 && gone > total % 10;
  const taken = across ? [] : gone % 10 === 0 ? pic.bars.slice(pic.bars.length - gone / 10) : pic.dots.slice(pic.dots.length - gone);
  const grey = () => taken.forEach((x) => x.classList.add('gone'));
  const after = basket(c.stage, gone, step === 3);
  const pulse = answering(c, { values: spec.body.options, right: (v) => sub.answer(spec, st, v) === 'right', open: () => { box.open(); takeAway(taken); }, after, check: spec.check });
  const left: TensPic = { box: pic.box, bars: pic.bars.filter((x) => !taken.includes(x)), dots: pic.dots.filter((x) => !taken.includes(x)) };
  c.hint = hintOf(spec.hint, pulse, {
    countTens: () => { box.open(); grey(); void countTens(c, [left]); },
    takeTens: () => { box.open(); void takeTens(c, pic, gone); },
  });
}
