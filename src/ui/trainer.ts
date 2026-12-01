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
import { BOARD_GIVES, DEW_TOPICS, offerKinds, topicsToday } from '../game/board-finds';
import { dayKey } from '../game/playtime';
import { findIcon } from './finds';
import { t, tf, type Key } from './strings';
import './trainer.css';

/** The picture of each skill on its button. */
export const SKILL_ICON: Partial<Record<SkillId, string>> = {
  count: '🍎', add: '➕', sub: '➖', compare: '⚖️', series: '🔢', pattern: '🔁', memory: '🧠', classify: '🧺',
  compose: '🏠', attention: '🔍', assemble: '🧩',
};

/** `pick`: the skill chosen and the finds the card showed it may earn (none: the day's sessions pay no more). */
export interface BoardHooks { save: Save; pause(on: boolean): void; say?(): void; pick(skill: SkillId, offer: CollectKind[]): void }

const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** What the walkthrough reads of the card (?debug): open, its skills, the finds it offers; `choosing` - the card of the finds. */
export const boardState: { open: boolean; skills: SkillId[]; offer: CollectKind[]; choosing: CollectKind[] } = { open: false, skills: [], offer: [], choosing: [] };

const rootOf = () => {
  let root = document.getElementById('board');
  if (!root) { root = make('div'); root.id = 'board'; document.body.appendChild(root); }
  root.className = '';
  root.innerHTML = '';
  return root;
};

/** A row of finds: their pictures, each with "+BOARD_GIVES" (the card's "may earn", the buttons of the choice). */
const findMark = (k: CollectKind) => { const s = make('span', 'bd-find'); s.innerHTML = `${findIcon(k)}<b>+${BOARD_GIVES}</b>`; s.dataset.kind = k; return s; };

/** Opens the card; it closes by its cross or by a skill chosen. */
export function openBoard(h: BoardHooks): void {
  const root = rootOf();
  const card = make('div', 'bd-card'), close = make('button', 'bd-close', '✕'), list = make('div', 'bd-skills');
  close.id = 'boardClose';
  card.append(make('h2', '', t('board_title')));
  const days = trainDays(h.save);
  if (days >= 2) card.append(make('p', 'bd-days', tf('board_days', { n: days })));
  const offer = trainPays(h.save) ? offerKinds(h.save) : [];
  if (offer.length) {
    const earn = make('p', 'bd-earn');
    earn.append(make('span', 'lb', t('board_earn')), ...offer.map(findMark));
    card.append(earn);
  }
  // the dew drop of the day (PLAY-41): its picture and a dot for each different skill played today, DEW_TOPICS in all
  const topics = make('p', 'bd-topics');
  const n = topicsToday(h.save, dayKey(new Date()));
  topics.innerHTML = `${findIcon('dew')}<span class="dots">${'●'.repeat(n)}${'○'.repeat(DEW_TOPICS - n)}</span>`;
  topics.dataset.n = String(n);
  card.append(topics);
  const shut = () => { root.className = 'hidden'; root.innerHTML = ''; boardState.open = false; boardState.skills = []; boardState.offer = []; h.pause(false); };
  const skills = trainSkills(h.save);
  for (const k of skills) {
    const b = make('button', 'bd-skill');
    b.dataset.skill = k;
    b.append(make('span', 'ic', SKILL_ICON[k] ?? '⭐'), make('span', 'nm', t(('sk_' + k) as Key)));
    b.addEventListener('click', () => { shut(); h.pick(k, offer); });
    list.appendChild(b);
  }
  card.append(list, close);
  root.appendChild(card);
  close.addEventListener('click', shut);
  h.pause(true);
  boardState.open = true; boardState.skills = skills; boardState.offer = offer;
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
