/**
 * When a word of an event that waits may start (VOICE-17, src/core/voice.ts `tickLater`): the screen must be the
 * heroine's. That is the game's own calm moment, the one a stop point of "Play" may come in at (./stops.ts `mayStop`:
 * no task, no scene or talk, no card, no open panel) - with the controls hers (the frame's `canMove`), no offer of a
 * break on screen and the cat not asleep after one: a word that waits wakes nobody and talks over no card.
 *
 * The other way round nothing holds: a waiting line makes no screen busy. The reload after a long time in the
 * background (./relaunch.ts `freeScreen`) reads the game, not the queue, and a line still waiting when the page reloads
 * is simply never said - whatever marks it as told is set only when it starts.
 */
import type { Shown } from './relaunch';
import { mayStop, type StopHost } from './stops';

const onPage: Shown = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };

export function calmScreen(g: StopHost, canMove: boolean, shown: Shown = onPage): boolean {
  return canMove && mayStop(g, 'play') && !shown('breakCard') && !shown('sleep');
}
