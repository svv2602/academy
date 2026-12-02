/**
 * The cat's card of two goals after the final, while the next arch dozes (src/game/explore-goals.ts, an addition to
 * PLAY-36): the cat, two buttons - a goal each, its sign and its words - and ✕. Nothing is lost by ✕: the sparkles lead
 * to the nearest thing not found, as before. Drawn as the dare's card (./dare.ts, ./trade.css: the same place on the
 * screen); each button is 52 px high.
 */
import type { GoalKind } from '../game/explore-goals';
import { t, type SpokenKey } from './strings';
import './trade.css';

const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** The sign of each kind of goal on its button. */
const SIGN: Record<GoalKind, string> = { secret: '🗝️', piece: '🧩', find: '🍄', star: '⭐' };
/** The words of a goal: on its button and said by the cat. */
export const goalKey = (kind: GoalKind): SpokenKey => `goal_${kind}`;

/** The words of the goal picked while the arch dozes (src/game/explore-lead.ts keeps it): a tap on the cat says them. */
export const goalNow: { key: SpokenKey | null } = { key: null };

/** Whether the card is up, and its goals: what the walkthrough reads (?debug). */
export const choiceState: { open: boolean; kinds: GoalKind[] } = { open: false, kinds: [] };

/** Whether another card holds the place of the cards (a trade, the dare): the goals do not cover it. */
export function cardsBusy(): boolean {
  const r = document.getElementById('trade');
  return !!r && !choiceState.open && !r.classList.contains('hidden') && r.childElementCount > 0;
}

let withdraw: (() => void) | null = null;
/** Takes the card away with nothing picked (the screen is no longer the heroine's): `chooseGoal` resolves -2. */
export function withdrawGoal(): void { withdraw?.(); }

/** Shows the card of the goals `kinds`; resolves the index of the one picked, -1 on ✕, -2 if withdrawn. */
export function chooseGoal(kinds: readonly GoalKind[]): Promise<number> {
  let root = document.getElementById('trade');
  if (!root) { root = make('div'); root.id = 'trade'; document.body.appendChild(root); }
  const place = root;
  place.className = ''; place.innerHTML = '';
  const box = make('div', 'tr-card tr-choice goal-card'), row = make('div', 'tr-row');
  box.id = 'exploreChoice';
  box.appendChild(make('div', 'tr-who', '🐱'));
  box.appendChild(row);
  place.appendChild(box);
  Object.assign(choiceState, { open: true, kinds: [...kinds] });
  return new Promise((done) => {
    const end = (i: number) => { withdraw = null; place.className = 'hidden'; place.innerHTML = ''; Object.assign(choiceState, { open: false, kinds: [] }); done(i); };
    withdraw = () => end(-2);
    kinds.forEach((kind, i) => {
      const b = make('button', 'big tr-play');
      b.id = `goal_${i}`; b.dataset.kind = kind;
      b.innerHTML = `<span class="ic">${SIGN[kind]}</span> ${t(goalKey(kind))}`;
      b.addEventListener('click', () => end(i));
      row.appendChild(b);
    });
    // ✕ as the trade's «bye»: a button of the row, as big as the goals
    const x = make('button', 'big tr-bye', '✕');
    x.id = 'goalClose'; x.setAttribute('aria-label', t('close'));
    x.addEventListener('click', () => end(-1));
    row.appendChild(x);
  });
}
