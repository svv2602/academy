/**
 * «Скільки впаде?» of the dominoes (the customer 2026-12-13 «Угадайка позже, голос да»; 2026-12-14 «Отдельная кнопка»):
 * by the first domino of a chain of GUESS_FROM at least a second button stands over «Штовхнути». It shows a card of three
 * numbers; she picks one, the chain falls by itself with its count over each domino, and the cat says how her guess came
 * out - in place of its word of a record. No star, no skill, no loss: a toy. «Штовхнути» stays as it was.
 */
import * as THREE from 'three';
import { createStage, type Game } from '../../game/context';
import { GUESS_FROM, guessChoices, guessOutcome } from '../../game/build/domino';
import type { WorldScope } from '../../game/scope';
import { chooseOne, withdrawCard } from '../../ui/choice-card';
import { t } from '../../ui/strings';
import { el } from '../../ui/ui';
import type { GladePlot } from './plot';
import './guess.css';

export const GUESS_CARD = { id: 'guessCard', who: '🤔', cls: 'guess-card', closeId: 'guessNo' } as const;
/** m over the ground: where a domino's number stands (a domino is 1.15 m high). */
const COUNT_UP = 1.5;

export function createGuess(g: Game, scope: WorldScope, plots: () => readonly GladePlot[]) {
  const stage = createStage(g, () => {});
  const button = document.createElement('button');
  button.id = 'btnGuess';
  button.className = 'round hidden';
  // right after the action button: hidden with it (guess.css)
  el.btnAct.after(button);
  const counts = document.createElement('div');
  counts.id = 'dominoCounts';
  document.body.appendChild(counts);
  /** Her number while the chain she guessed falls, and its plot. */
  let played: { plot: GladePlot; guess: number } | null = null;
  /** The plot whose dominoes carry their count: until they stand up again, past the cat's word. */
  let counting: GladePlot | null = null;
  let choosing = false;
  const v = new THREE.Vector3();

  /** The plot with a chain to guess at her feet. */
  const due = () => {
    for (const plot of plots()) {
      const near = plot.dominoNear();
      if (near && near.length >= GUESS_FROM) return { plot, ...near };
    }
    return null;
  };
  function ask() {
    const at = choosing ? null : due();
    if (!at) return;
    const numbers = guessChoices(at.length, at.total);
    choosing = true; stage.take();
    button.classList.add('hidden');
    void g.speech.line('glade_domino_ask', 'hint', 6000);
    void chooseOne(GUESS_CARD, numbers.map((n) => ({ id: `guess_${n}`, icon: '', text: String(n), data: { n: String(n) } })))
      .then((i) => {
        choosing = false; stage.release();
        if (i < 0 || !at.plot.shove(at.x, at.z)) return;
        played = { plot: at.plot, guess: numbers[i] };
        counting = at.plot;
      });
  }
  // by a finger going down, as the action button (src/core/input.ts): a click would not come to a second finger
  scope.on(button, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ask(); });

  /** A number over each domino of the guessed chain that has begun to fall. */
  function number() {
    const points = counting ? counting.counted(COUNT_UP) : [];
    if (!points.length && !played) counting = null;
    while (counts.childElementCount > points.length) counts.lastElementChild!.remove();
    points.forEach((p, i) => {
      let span = counts.children[i] as HTMLElement | undefined;
      if (!span) { span = document.createElement('span'); span.textContent = String(i + 1); counts.appendChild(span); }
      v.copy(p).project(g.camera);
      span.style.left = `${((v.x + 1) / 2) * innerWidth}px`;
      span.style.top = `${((1 - v.y) / 2) * innerHeight}px`;
      span.hidden = v.z > 1;
    });
  }

  scope.own(() => { withdrawCard(GUESS_CARD.id); button.remove(); counts.remove(); });

  return {
    update() {
      const show = !g.busy && !el.btnAct.classList.contains('hidden') && el.btnAct.textContent === t('glade_push') && !!due();
      if (show && button.classList.contains('hidden')) button.textContent = `🤔 ${t('glade_guess')}`;
      button.classList.toggle('hidden', !show);
      number();
    },
    /** A chain of `plot` came down, `fell` dominoes: the cat's line of her guess, null - none was guessed. */
    ended(plot: GladePlot, fell: number) {
      if (played?.plot !== plot) return null;
      const how = guessOutcome(played.guess, fell);
      played = null;
      return `glade_domino_${how}` as const;
    },
    /** The walkthrough's (?debug): her guess being played. */
    state: () => ({ choosing, guess: played?.guess ?? null }),
  };
}
