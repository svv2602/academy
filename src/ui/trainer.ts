/**
 * The card of the magic board (src/game/trainer.ts): the skills she may train, each a big button with its picture and
 * its name; over them, from two on, the days in a row, and - while the day's sessions still pay - what a session may
 * earn: the finds she will choose one of (LEARN-32, src/game/board-finds.ts). A skill touched closes the card and starts
 * its session; the cross closes it with nothing started. The game stands while the card is open.
 *
 * During a session the dots over the task (●●○○) say how many tasks are done of the session's; at its end, when it
 * pays, the card of the finds: one of them taken (no cross - it is hers, and nothing is lost by waiting).
 */
import type { Save } from '../core/save';
import type { SkillId } from '../game/skills';
import type { CollectKind } from '../game/collections';
import { trainDays, trainPays, trainSkills } from '../game/trainer';
import { BOARD_GIVES, offerKinds } from '../game/board-finds';
import { findIcon } from './finds';
import { icon, iconHtml, signHtml } from './icons';
import { scrollCue } from './scroll-cue';
import { coverBubble } from './bubble-cover';
import { t, tf, type Key } from './strings';
import './window.css';
import './trainer.css';

/** The picture of each skill on its button. */
export const SKILL_ICON: Partial<Record<SkillId, string>> = {
  count: '🍎', add: '➕', sub: '➖', compare: '⚖️', series: '🔢', pattern: '🔁', memory: '🧠', classify: '🧺',
  compose: '🏠', attention: '🔍', assemble: '🧩', problems: '📜',
};

/** The example drawn in chalk on a skill's cell (2026-12-15, the board as a school one): a skill with none keeps its picture. */
export const SKILL_EXAMPLE: Partial<Record<SkillId, string>> = {
  count: '1 2 3', add: '5 + 3', sub: '7 − 2', compare: '4 < 9', series: '2 4 6 ?', pattern: '▲●▲ ?', compose: '8 = 5 + ?', problems: '?!',
};

/**
 * `pick`: the skill chosen and the finds the card showed it may earn (none: the day's sessions pay no more). `advice`: the
 * skill the cat advises today (src/game/homework.ts) - its button wears the cat, or a tick once the homework is `done`.
 */
export interface BoardHooks {
  save: Save; pause(on: boolean): void; say?(): void; pick(skill: SkillId, offer: CollectKind[]): void;
  advice?: SkillId | null; done?: boolean;
  /** The stars a session of the skill pays now (src/game/trainer.ts sessionPay): written on its button. */
  pay?(skill: SkillId): number;
}

const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** What the walkthrough reads of the card (?debug): open, its skills, the finds it offers; `choosing` - the card of the finds. */
export const boardState: { open: boolean; skills: SkillId[]; offer: CollectKind[]; choosing: CollectKind[]; advice: SkillId | null; done: boolean } = { open: false, skills: [], offer: [], choosing: [], advice: null, done: false };

const rootOf = () => {
  let root = document.getElementById('board');
  if (!root) { root = make('div'); root.id = 'board'; document.body.appendChild(root); }
  root.className = '';
  root.innerHTML = '';
  return root;
};

/** A row of finds: their pictures, each with "+BOARD_GIVES" (the card's "may earn", the buttons of the choice). */
const findMark = (k: CollectKind) => { const s = make('span', 'bd-find'); s.innerHTML = `${findIcon(k)}<b>+${BOARD_GIVES}</b>`; s.dataset.kind = k; return s; };

/** The least size a skill's name steps down to before a word of it may break after all (`.nm.squeezed`). */
export const NAME_MIN_PX = 13;
/** Whether the words of a name stick out of its box (the box is as wide as its button leaves it). */
const sticksOut = (nm: HTMLElement) => nm.scrollWidth > nm.clientWidth + 0.5;

/**
 * A skill's name breaks only between its words. Where its longest word is wider than its button leaves room for - four
 * in a row on a phone held sideways, «Закономірності» broke into «Закономірно / сті» (832×384, the installed game on the
 * S22, 2026-12-05) - the name's own size steps down a pixel at a time until the word fits: measured here, on the device,
 * in the font it really draws with, never a width worked out in one machine's font. Below NAME_MIN_PX the word may
 * break after all, rather than stick out of its button.
 */
export function fitNames(list: HTMLElement, out: (nm: HTMLElement) => boolean = sticksOut): void {
  for (const nm of list.querySelectorAll<HTMLElement>('.nm')) {
    nm.style.fontSize = '';
    nm.classList.remove('squeezed');
    let px = parseFloat(getComputedStyle(nm).fontSize);
    if (!(px > 0)) continue;                             // not laid out (a hidden page, a test without layout)
    while (out(nm) && px > NAME_MIN_PX) { px -= 1; nm.style.fontSize = `${px}px`; }
    if (out(nm)) nm.classList.add('squeezed');
  }
}

/** Opens the card; it closes by its cross or by a skill chosen. */
export function openBoard(h: BoardHooks): void {
  const root = rootOf();
  const card = make('div', 'bd-card'), close = make('button', 'bd-close'), list = make('div', 'bd-skills');
  close.id = 'boardClose'; close.appendChild(icon('close'));
  card.append(make('h2', '', t('board_title')));
  const offer = trainPays(h.save) ? offerKinds(h.save) : [];
  if (offer.length) {
    const earn = make('p', 'bd-earn');
    earn.append(make('span', 'lb', t('board_earn')), ...offer.map(findMark));
    card.append(earn);
  }
  // the days in a row, one line over the skills (a line less than the earnings: the card at its fullest - two days and
  // more, three finds to earn, every skill - keeps its room on a phone lying)
  const days = trainDays(h.save);
  if (days >= 2) { const p = make('p', 'bd-topics'); p.append(make('span', 'bd-days', tf('board_days', { n: days }))); card.append(p); }
  const shut = () => { coverBubble('board', false); root.className = 'hidden'; root.innerHTML = ''; boardState.open = false; boardState.skills = []; boardState.offer = []; h.pause(false); };
  const skills = trainSkills(h.save);
  for (const k of skills) {
    const b = make('button', 'bd-skill');
    b.dataset.skill = k;
    const ex = SKILL_EXAMPLE[k];
    b.append(make('span', ex ? 'ic ex' : 'ic', ex ?? SKILL_ICON[k] ?? '⭐'), make('span', 'nm', t(('sk_' + k) as Key)));
    // the cat's advice of the day (src/game/homework.ts): a badge on the corner of its button - the cat, a tick once done
    if (k === h.advice) { b.classList.add('bd-advice'); const m = make('span', 'bd-cat'); m.innerHTML = h.done ? iconHtml('check') : signHtml('tab-cat', '🐱'); m.dataset.done = h.done ? '1' : ''; b.appendChild(m); }
    const pay = h.pay?.(k);
    if (pay) { const p = make('span', 'bd-pay', `${pay}`); p.append(icon('star')); p.dataset.pay = String(pay); b.appendChild(p); }
    b.addEventListener('click', () => { shut(); h.pick(k, offer); });
    list.appendChild(b);
  }
  card.append(list, close);
  card.classList.add('scroll-area');   // a low window scrolls: the fade at its foot says it goes on
  root.appendChild(card);
  scrollCue(card);
  fitNames(list);
  // the game's font may come after the card (a first start without it kept): measured again in it
  void document.fonts?.ready.then(() => { if (list.isConnected) fitNames(list); });
  close.addEventListener('click', shut);
  h.pause(true);
  coverBubble('board', true);   // the card lies over the place of the cat's bubble on a low window; its advice is said by the voice
  boardState.open = true; boardState.skills = skills; boardState.offer = offer; boardState.advice = h.advice ?? null; boardState.done = h.done === true;
  h.say?.();
}

/** The card of the finds at the end of a paid session: resolves the kind she took. The game stands while it is open. */
export function chooseFind(offer: readonly CollectKind[], pause: (on: boolean) => void): Promise<CollectKind> {
  const root = rootOf();
  const card = make('div', 'bd-card bd-choose'), list = make('div', 'bd-finds');
  card.append(make('h2', '', t('board_choose')), list);
  root.appendChild(card);
  pause(true);
  boardState.choosing = [...offer];
  return new Promise((done) => {
    for (const k of offer) {
      const b = make('button', 'bd-take');
      b.dataset.kind = k;
      b.append(findMark(k));
      b.addEventListener('click', () => {
        root.className = 'hidden'; root.innerHTML = ''; boardState.choosing = [];
        pause(false);
        done(k);
      });
      list.appendChild(b);
    }
  });
}

/** The dots over the task: `done` of `of` tasks filled; null takes them away. */
export function boardDots(done: number | null, of = 0): void {
  let dots = document.getElementById('boardDots');
  if (done === null) { dots?.remove(); return; }
  const card = document.querySelector('#task .t-card');
  if (!card) return;
  if (!dots) { dots = make('div', 'bd-dots'); dots.id = 'boardDots'; }
  if (dots.parentElement !== card) card.appendChild(dots);
  dots.innerHTML = '';
  for (let i = 0; i < of; i++) dots.appendChild(make('i', i < done ? 'on' : ''));
  dots.dataset.done = String(done);
}
