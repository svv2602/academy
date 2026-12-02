/**
 * The panel show of the recipe of the day (../tasks/recipe.ts, Season 2, step 3): the recipe on a card - a sentence a
 * step, in Ukrainian whatever the language of the game, as every text to read (В5; the Russian one a small caption
 * under it) - the pot, and the finds of the recipe with one or two more. A find tapped in its turn goes into the pot; one
 * out of turn shakes and stays usable (its step may come later). Nothing is spent here: the cauldron brews once the task
 * is solved (src/game/recipe-day.ts). The finds are drawn without the frame of their tier: a ring there would look like the
 * outline of the hint.
 * The hint: rung 1 - the sentences light one by one, nothing said; rung 2 - the cat's "read it again, slowly", the number
 * of each step by its sentence and the finds of the recipe outlined; rung 3 - "look at what glows", the next find pulses.
 */
import { recipe, type RecipeSpec } from '../tasks/recipe';
import { findIcon } from '../../ui/finds';
import { lang } from '../../ui/strings';
import { el, tap, wait, type PanelCtx } from './panel';
import { SHAKE_BACK_MS, hintOf } from './flow';
import './recipe.css';

/** How long a sentence stays lit on rung 1. */
export const LINE_MS = 1400;

export function recipeView(spec: RecipeSpec, c: PanelCtx) {
  const st = recipe.start(spec), b = spec.body;
  const card = el('div', 'recipe-card');
  card.dataset.recipe = b.recipe;
  const lines = b.uk.map((t) => {
    const p = el('p', 'recipe-line', t);
    p.lang = 'uk';
    card.appendChild(p);
    return p;
  });
  if (lang === 'ru') card.appendChild(el('small', 'recipe-ru', b.ru.join(' ')));
  const pot = el('div', 'recipe-pot');
  pot.appendChild(el('span', 'recipe-bowl', '🍲'));
  const top = el('div', 'recipe-top');
  top.append(card, pot);
  c.stage.appendChild(top);
  const row = el('div', 'recipe-row');
  const list = b.options.map((k, i) => {
    const btn = el('button', 'it big recipe-find');
    btn.innerHTML = findIcon(k, false);
    btn.dataset.kind = k;
    tap(btn, () => {
      if (!c.alive) return;
      const out = recipe.answer(spec, st, i);
      // out of turn: a mistake, the find stays usable (its step may come later)
      if (out === 'wrong') { c.wrong(btn); setTimeout(() => btn.classList.remove('no'), SHAKE_BACK_MS); return; }
      const into = el('span', 'recipe-in');
      into.innerHTML = findIcon(k, false);
      pot.appendChild(into);
      if (out === 'right') c.right();
    });
    row.appendChild(btn);
    return btn;
  });
  c.stage.appendChild(row);
  c.cheat = () => { for (const i of recipe.solution(spec, st)) list[i].dispatchEvent(new PointerEvent('pointerdown')); };
  c.hint = hintOf(spec.hint, null, {
    readAlong: () => {
      const round = c.wrongs;
      void (async () => {
        for (const l of lines) {
          if (!c.alive || c.wrongs !== round) break;
          l.classList.add('lit');
          await wait(LINE_MS);
          l.classList.remove('lit');
        }
      })();
    },
    slowly: () => { b.options.forEach((k, i) => { if (b.steps.some((s) => s.kind === k)) list[i].classList.add('outline'); }); },
    numberSteps: () => { lines.forEach((l, i) => { if (!l.querySelector('.recipe-n')) l.prepend(el('b', 'recipe-n', String(i + 1))); }); },
    pulseNext: () => { const next = recipe.solution(spec, st)[0]; if (next !== undefined) list[next].classList.add('pulse'); },
  });
}
