/**
 * Bulk's call on the echo shells in the world (PLAY-59; the places, the rounds and the course: ./echo-call.ts). His
 * chain done and the shells' secret found, the heroine at the shells (within OFFER_R of where she listens), far from his
 * home (nobody sees him go), the secret's tune not sounding, a calm screen for CALM_S of game time: Bulk is hidden behind
 * the garden's great shell and the game starts - «Повториш мою пісеньку?» once a visit, then his call, which waits for
 * any line to end. While the game holds the shells, a tap on a shell is the game's (./secrets.ts `echo`): the secret's
 * tune, its find and its stars stay as they were, and the shells' «listen» is off. A game over, the next starts once the
 * heroine has swum away from the shells and come back.
 *
 * Away from home (hidden, or out beside the great shell) - as Iskorka leading (./grotto-lead-play.ts, the lead's
 * condition 4): his talk is off; a tap on him while he is out says his line again, no task; whatever calls him to talk
 * calls him home first - the heroine within the reach of his talk at his home for RECALL_S, the world's `recall()`
 * before any talk. Won: the world's mark `echo: played` (src/game/marks.ts). No stars, no skill.
 */
import * as THREE from 'three';
import { speaking, willSay } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { cardsBusy } from '../../ui/choice-card';
import { t } from '../../ui/strings';
import { AWAY_R, CALM_S, OFFER_R, ROUNDS, SEEN_R, createEcho, hideSpot, peekSpot, type EchoEnd, type EchoPhase } from './echo-call';
import { TALK_R } from './grotto-lead';
import { RECALL_S } from './grotto-lead-play';
import { ZONES } from './layout';
import { SHELLS_FLAG, SHELL_COLOUR_NAMES, SHELL_NOTES, shellsOf, type SeaSecrets } from './secrets';

/** The world's mark of the game (src/game/marks.ts) and its value: won once at least. */
export const ECHO_MARK = 'echo';
export const ECHO_PLAYED = 'played';
/** His lines, in his own voice. */
export const ECHO_ASK = 'bulk_echo_ask', ECHO_FOUND = 'bulk_echo_found';
/** m from the shells: swum this far after a game, the heroine may meet the next as she comes back. */
export const REARM_R = AWAY_R + 4;

export interface EchoPlayHost {
  readonly g: Game;
  readonly ws: WorldState;
  readonly bulk: Npc;
  /** The number of steps of his chain. */
  readonly steps: number;
  /** m over his feet: the middle of his figure (where a tap on him is measured from). */
  readonly middle: number;
  readonly shells: SeaSecrets['shells'];
  /** The secret's own tune sounds now (a game does not start over it). */
  readonly tuneOn: () => boolean;
}

/** A note of his call as it was sung: the shell, its colour and its note, and its flash then (1 - lit). */
export interface EchoFlash { shell: number; colour: string; note: number; flash: number }

export interface EchoPlay {
  /** He is home: his talk is on, he turns to the heroine. */
  readonly home: () => boolean;
  /** Called to talk: home at once if he is away. */
  readonly recall: () => void;
  /** The game holds the shells: a tap on one is its (./secrets.ts `echo`). */
  readonly claims: () => boolean;
  /** A touch of shell `i` while the game holds them. */
  touch(i: number): void;
  /** A tap on him while he is out: his line again. True - the tap is taken. */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  update(dt: number, canMove: boolean): void;
  readonly debug: {
    state(): { due: boolean; phase: EchoPhase; home: boolean; claims: boolean; round: number; seq: readonly number[]; pos: number; wrongs: number; repeats: number;
      end: EchoEnd | null; flashes: readonly EchoFlash[]; mark: string | null; asked: boolean; armed: boolean; bulk: { x: number; z: number }; middle: { x: number; y: number; z: number } };
  };
}

export function createEchoPlay(host: EchoPlayHost, scope: WorldScope, rng: () => number = Math.random): EchoPlay {
  const { g, ws, bulk } = host;
  const actor = bulk.actor;
  const front = shellsOf().front;
  const v = new THREE.Vector3();
  let gone = false;
  const flashes: EchoFlash[] = [];
  const talk = () => { if (actor.has('Talk') && actor.has('Idle')) actor.once('Talk', 'Idle'); };
  // his lines, in his own voice; one the planner would turn away now (another line sounds) is left unsaid
  const line = (key: typeof ECHO_ASK | typeof ECHO_FOUND) => { talk(); if (willSay('hint')) void g.speech.line(key, 'hint', 6000, '🐉'); };
  const echo = createEcho({
    sing: (i) => { if (gone) return; host.shells.sing(i); flashes.push({ shell: i, colour: SHELL_COLOUR_NAMES[i], note: SHELL_NOTES[i], flash: host.shells.flash(i) }); },
    move: (at, face) => {
      if (gone) return;
      if (face === null) { actor.root.position.copy(bulk.pos); actor.heading = bulk.def.heading; actor.root.rotation.y = bulk.def.heading; return; }
      actor.root.position.set(at.x, g.groundY(at.x, at.z), at.z);
      actor.heading = face; actor.root.rotation.y = face;
    },
    say: (key) => { if (!gone) line(key === 'ask' ? ECHO_ASK : ECHO_FOUND); },
    won: () => { if (setMark(ws, ECHO_MARK, ECHO_PLAYED, dayKey(new Date()))) g.persist(); },
  }, rng);
  // the world left: home, quietly - nothing more drawn or said in a world taken down
  scope.own(() => { gone = true; echo.home('left'); });

  const due = () => (ws.quests[bulk.def.id] ?? 0) >= host.steps && ws.flags[SHELLS_FLAG] === true;
  const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const claims = () => { const p = echo.phase(); return p === 'call' || p === 'again' || p === 'listen'; };
  // this visit: his ask said once; a game over, the next only once she has swum away from the shells and come back
  let asked = false, armed = true, calm = 0, atHome = 0;
  return {
    home: () => echo.phase() === 'home',
    recall: () => echo.home('recalled'),
    claims,
    touch: (i) => echo.touch(i),
    tap(screenDist) {
      const p = echo.phase();
      if ((p !== 'glad' && p !== 'out') || g.busy) return false;
      const at = actor.root.position;
      if (screenDist(v.set(at.x, at.y + host.middle, at.z)) > (g.touch ? 64 : 44)) return false;
      line(ECHO_FOUND);
      return true;
    },
    update(dt, canMove) {
      const hp = g.hero.root.position, at = actor.root.position;
      const fromShells = dist(hp, front), fromHome = dist(hp, bulk.pos);
      echo.update(dt, { fromShells, unseen: fromHome > SEEN_R && dist(hp, at) > SEEN_R, busy: g.busy || !canMove || cardsBusy(), hold: speaking() });
      // called home: the heroine at his home, within the reach of his talk, a moment
      if (echo.away() && fromHome < TALK_R) { if ((atHome += dt) >= RECALL_S) { atHome = 0; echo.home('recalled'); } }
      else atHome = 0;
      if (echo.phase() === 'home' && fromShells > REARM_R) armed = true;
      // a game starts: due, he home and far from her (nobody sees him go), she at the shells, their tune not sounding, a calm screen
      if (!due() || echo.phase() !== 'home' || !armed || fromShells > OFFER_R || fromHome <= SEEN_R || host.tuneOn() || !calmScreen(g, canMove) || cardsBusy()) { calm = 0; return; }
      if ((calm += dt) < CALM_S) return;
      calm = 0; armed = false; flashes.length = 0;
      echo.start(!asked);
      asked = true;
    },
    debug: {
      state: () => {
        const s = echo.state(), p = actor.root.position;
        return { due: due(), phase: echo.phase(), home: echo.phase() === 'home', claims: claims(), round: s.round, seq: [...s.seq], pos: s.pos, wrongs: s.wrongs,
          repeats: s.repeats, end: s.end, flashes: [...flashes], mark: markOf(ws, ECHO_MARK)?.v ?? null, asked, armed,
          bulk: { x: p.x, z: p.z }, middle: { x: p.x, y: p.y + host.middle, z: p.z } };
      },
    },
  };
}

/**
 * The game as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract of the kind "echo"
 * is told in tools/world-pass.mjs, step 4e): where she listens, his home, where he hides and swims out, his lines, the
 * rounds, the shells where a tap on each is measured from, a point far from all of it.
 */
export function echoEpisode(play: EchoPlay, bulkHome: { x: number; z: number }, shells: SeaSecrets['shells']) {
  return {
    id: ECHO_MARK,
    kind: 'echo',
    due: () => play.debug.state().due,
    meet: { ...shellsOf().front },
    home: { x: bulkHome.x, z: bulkHome.z },
    hide: hideSpot(), peek: peekSpot(),
    lines: { ask: ECHO_ASK, found: ECHO_FOUND },
    values: [ECHO_PLAYED],
    rounds: [...ROUNDS],
    talk: TALK_R,
    get talkLabel() { return t('talk'); },
    // the middle of the square: far from the shells and from his home
    away: { ...ZONES.square },
    shells: () => shells.middle.map((p) => ({ x: p.x, y: p.y, z: p.z })),
    state: () => play.debug.state(),
  };
}
