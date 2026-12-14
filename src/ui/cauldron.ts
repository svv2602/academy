/**
 * The card of the cauldron (PLAY-26, src/game/cauldron.ts): the recipes she may see in pictures - each kind with its
 * number and dots "have / need" - on one side; the cauldron and the stash on the other. A recipe touched is the one
 * brewed; a kind of the stash touched puts one find in (the cauldron boils); one the recipe does not ask is refused
 * with a little shake and nothing is spent. When the recipe is full the potion is done: the finds go, the potion is in
 * the row of the potions. Closing half way spends nothing. The game stands while the card is open.
 * Once a day, when the stash can brew a recipe of the card, the button «Рецепт дня» (LEARN-39, src/game/recipe-day.ts)
 * closes the card and gives that recipe as a task to read: its caller hands the way to run it (`recipe`).
 * A potion she wants (PLAY-48, src/game/potion-wish.ts) has its recipe chosen as the card opens; its finds missing, the pot
 * shows «📋» and the finds the board pays for it. The cat's bubble is out of sight while the card is open (it lay half
 * under it), its lines going on: what they tell is on the card.
 */
import type { Save } from '../core/save';
import { COLLECT_KINDS, type CollectKind } from '../game/collections';
import { brewReady, canBrew, finishBrew, haveFor, kindsOfRecipe, makesOf, putIn, shownRecipes, startBrew, wishedRecipe, type Brew, type Recipe } from '../game/cauldron';
import { inStash } from '../game/stash';
import { SUPPLY_LOOK } from './supplies';
import { findIcon } from './finds';
import { icon } from './icons';
import { trainPays } from '../game/trainer';
import { offerKinds } from '../game/board-finds';
import { t } from './strings';
import { recipeOfDay, recipeShown } from '../game/recipe-day';
import { dayKey } from '../game/playtime';
import { coverBubble } from './bubble-cover';
import './cauldron.css';

/**
 * `say`: the cat's line (g.speech): on opening, on a recipe she has not finds enough for, on a potion done; `text` - the
 * caption, when it is not the line's own (cauldron_board: the line and the pictures of the finds the board offers).
 */
export interface CauldronHooks {
  save: Save; persist(): void; pause(on: boolean): void;
  say?(key: 'cauldron_hi' | 'cauldron_more' | 'cauldron_board' | 'cauldron_done' | 'cauldron_three' | 'cauldron_dew', text?: string): void;
  done?(recipe: Recipe): void;
  /** The recipe of the day as a task (src/game/recipe-day.ts `runRecipeTask`), once the card is closed; none - no button. */
  recipe?(r: Recipe): void;
}

/**
 * The finds recipe `r` lacks that the magic board offers now (LEARN-32: the cat at the cauldron sends her to the board,
 * «На дошці можна заробити …!») - none while the day's sessions pay no more or the board offers other kinds.
 */
export function boardHas(s: Save, r: Recipe): CollectKind[] {
  if (!trainPays(s)) return [];
  const offer = offerKinds(s);
  return kindsOfRecipe(r).filter((k) => haveFor(s, r, k) < (r.need[k] ?? 0) && offer.includes(k));
}

const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** What the walkthrough reads of an open card (?debug). */
export const cauldronState: { open: boolean; brew: Brew | null; page: 'plain' | 'strong'; day: string | null } = { open: false, brew: null, page: 'plain', day: null };

/** Opens the card; it closes by its cross. */
export function openCauldron(h: CauldronHooks): void {
  let root = document.getElementById('cauldron');
  if (!root) { root = make('div'); root.id = 'cauldron'; document.body.appendChild(root); }
  root.className = '';
  root.innerHTML = '';
  const card = make('div', 'cd-card'), list = make('div', 'cd-recipes'), side = make('div', 'cd-side');
  const close = make('button', 'cd-close'), pot = make('div', 'cd-pot'), stash = make('div', 'cd-stash');
  close.id = 'cauldronClose'; close.appendChild(icon('close'));
  side.append(pot, stash);
  card.append(list, side, close);
  root.appendChild(card);
  h.pause(true);
  // the cat's bubble out of sight under the card (it lay half under it: PLAY-48), its line going on; back as it closes
  coverBubble('cauldron', true);
  cauldronState.open = true; cauldronState.page = 'plain'; cauldronState.day = null;
  const shut = () => {
    root!.className = 'hidden'; root!.innerHTML = '';
    cauldronState.open = false; cauldronState.brew = null; cauldronState.day = null;
    coverBubble('cauldron', false);
    h.pause(false);
  };
  // the recipe of the day: the card closes, the task of reading it opens. In the row of the tabs (drawn below): a card
  // with every world fills the height already, a row of its own would make it scroll
  const dayNow = dayKey(new Date()), today = h.recipe ? recipeOfDay(h.save, dayNow) : null;
  let day: HTMLElement | null = null;
  if (today && h.recipe) {
    // shown, it stays the recipe of this day: a wish told of later takes its place only the next day (PLAY-48)
    recipeShown(h.save, today, dayNow); h.persist();
    day = make('button', 'cd-day', t('cauldron_recipe_day'));
    // not `data-recipe`: that names the recipes of the card, and a walk that presses one must never press this
    day.dataset.day = today.id;
    cauldronState.day = today.id;
    day.addEventListener('pointerdown', (e) => { e.preventDefault(); shut(); h.recipe!(today); });
  }
  let brew: Brew | null = null;
  /** Which recipes the list shows (PLAY-41): the plain ones, or the strong ones on their own tab - all of them did not fit. */
  let page: 'plain' | 'strong' = 'plain';
  /**
   * A recipe chosen (touched, or the one of a potion she wants as the card opens): the brew starts; finds missing - the
   * cat sends her to the board for those it offers (their pictures in the caption, those that have an emoji), else says
   * more finds are needed. Returns the line said, null - none (it can be brewed).
   */
  const pick = (r: Recipe): 'cauldron_board' | 'cauldron_more' | null => {
    brew = startBrew(r); cauldronState.brew = brew; pot.className = 'cd-pot'; pot.textContent = '';
    if (canBrew(h.save, r)) return null;
    const board = boardHas(h.save, r);
    if (board.length) {
      // the step on the card itself (PLAY-48): the bubble is out of sight while the card is open
      pot.className = 'cd-pot board'; pot.innerHTML = `📋 ${board.map((k) => findIcon(k)).join(' ')}`;
      h.say?.('cauldron_board', [t('cauldron_board'), ...board.map((k) => COLLECT_KINDS[k].icon).filter(Boolean)].join(' '));
      return 'cauldron_board';
    }
    h.say?.('cauldron_more');
    return 'cauldron_more';
  };
  // the potion she wants (PLAY-48, src/game/potion-wish.ts: the cat told of its place) - chosen as the card opens, its
  // button pulsing: the one nearest step; its tab the page shown
  const wished = wishedRecipe(h.save);
  if (wished) { page = wished.makes ? 'strong' : 'plain'; cauldronState.page = page; }

  const draw = () => {
    list.innerHTML = '';
    const all = shownRecipes(h.save);
    if (all.some((r) => r.makes)) {
      const tabs = make('div', 'cd-tabs');
      for (const [id, html] of [['plain', '📜'], ['strong', '📜<sup class="x3">×3</sup>']] as const) {
        const tb = make('button', 'cd-tab' + (page === id ? ' sel' : ''));
        tb.innerHTML = html; tb.dataset.page = id;
        tb.setAttribute('aria-label', id === 'strong' ? `${t('book_recipes_t')} ×3` : t('book_recipes_t'));
        tb.addEventListener('pointerdown', (e) => { e.preventDefault(); page = id; cauldronState.page = id; draw(); });
        tabs.appendChild(tb);
      }
      if (day) tabs.appendChild(day);
      list.appendChild(tabs);
    } else {
      page = 'plain';
      if (day) { const row = make('div', 'cd-tabs'); row.appendChild(day); list.appendChild(row); }
    }
    const grid = make('div', 'cd-list');
    list.appendChild(grid);
    for (const r of all.filter((x) => !!x.makes === (page === 'strong'))) {
      const b = make('button', 'cd-recipe' + (brew?.recipe === r ? ' sel' : ''));
      b.dataset.recipe = r.id;
      for (const k of kindsOfRecipe(r)) {
        const need = r.need[k] ?? 0, have = Math.min(need, haveFor(h.save, r, k));
        // the number is always how many the recipe asks; the dots: gold - put in the cauldron already, green - in the stash
        const n = make('span', 'need'), put = brew?.recipe === r ? (brew.put[k] ?? 0) : 0;
        // a fruit of the garden that may stand in for it (src/game/garden.ts): «🦋/🌸1»
        const label = make('span'); label.innerHTML = `${findIcon(k)}${r.alt?.[k] ? `/${findIcon(r.alt[k]!)}` : ''}${need}`;
        n.append(label);
        const dots = make('span', 'dots');
        for (let i = 0; i < need; i++) dots.appendChild(make('i', i < put ? 'put' : i < have ? 'have' : ''));
        n.appendChild(dots);
        b.appendChild(n);
      }
      const gives = make('span', 'gives');
      gives.innerHTML = `${SUPPLY_LOOK[r.gives].icon}${makesOf(r) > 1 ? `<sup class="x3">×${makesOf(r)}</sup>` : ''}`;
      b.appendChild(gives);
      if (r === wished && brew?.recipe === r) b.classList.add('wish');
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); pick(r); draw(); });
      grid.appendChild(b);
    }
    stash.innerHTML = '';
    for (const k of Object.keys(COLLECT_KINDS) as CollectKind[]) {
      const n = inStash(h.save, k);
      if (!n) continue;
      const b = make('button');
      b.innerHTML = `${findIcon(k)} ${n - ((brew?.from ?? brew?.put)?.[k] ?? 0)}`;
      b.dataset.kind = k;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!brew) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
        if (putIn(h.save, brew, k) === 'refused') { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
        pot.classList.remove('boil'); void pot.offsetWidth; pot.classList.add('boil');
        if (brewReady(brew) && finishBrew(h.save, brew)) {
          const r = brew.recipe;
          pot.classList.add('done'); pot.textContent = SUPPLY_LOOK[r.gives].icon;
          h.persist(); h.say?.(r.makes ? 'cauldron_three' : 'cauldron_done'); h.done?.(r);
          brew = startBrew(r); cauldronState.brew = brew;
        }
        draw();
      });
      stash.appendChild(b);
    }
  };
  // the wished recipe chosen: its finds missing - the cat says where to get them, in place of the greeting
  const told = wished ? pick(wished) : null;
  draw();
  // a dew drop in the stash (PLAY-41): the cat tells what it stands in for, in place of its greeting
  if (!told) h.say?.(inStash(h.save, 'dew') > 0 ? 'cauldron_dew' : 'cauldron_hi');
  close.addEventListener('click', shut);
}
