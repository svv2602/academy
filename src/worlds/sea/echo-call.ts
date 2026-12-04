/**
 * Bulk's call on the echo shells (PLAY-59, the deferred episodes of the worlds: the customer's word of 2026-12-04
 * «Перекличка (Recommended)», the lead's «да» of 2026-12-04 with her conditions: Bulk hides). Once his chain is done and
 * the shells' secret found (./secrets.ts `echo_shells`), the heroine at the shells: Bulk, hidden behind the garden's great
 * shell, asks «Повториш мою пісеньку?» and sings a call of 2 notes on the three shells - each flashes in its colour as it
 * sings, seen without the sound. She touches the shells in the same order: the next round, 3 notes, then 4. Another
 * order: the shells just sound, and after a pause he sings the same call again - no mistake, no score. After the third
 * round he swims out beside the great shell, glad: «Ти мене почула! Це я співав!», the world's mark `echo: played`.
 * No stars, no skill: a free game, out of the skills; the secret's tune and its stars are not touched.
 *
 * In game time (the lead's condition 1): CALM_S of a calm screen before it starts, NOTE_S between the notes of a call,
 * CALL_PAUSE_S before a call, AGAIN_S before a call sung again, IDLE_S of no touch before the call again. The heroine
 * farther than AWAY_R from the shells - over. Away from home (hidden or out), he is home again once she is far from both
 * his place and his home (SEEN_R: nobody sees him go), or called home (./echo-call-play.ts).
 *
 * His model has the clips Idle, Talk and Swim (tools/clips.mjs keeps what the code names). Here the places and the
 * course of a game, pure; the world wires them to his figure, his voice and the shells (./echo-call-play.ts).
 */
import { LANDMARKS, type Place } from './layout';
import { shellsOf } from './secrets';

/** The rounds: the notes of each call. */
export const ROUNDS = [2, 3, 4] as const;
/** s of game time: a calm screen before a game; between the notes of a call; before a call; before a call again; of no touch before it again. */
export const CALM_S = 1.5, NOTE_S = 0.6, CALL_PAUSE_S = 0.8, AGAIN_S = 1.2, IDLE_S = 12;
/** s of game time glad beside the great shell. */
export const GLAD_S = 3;
/** m from the shells' front (where she listens, ./secrets.ts shellsOf): within OFFER_R a game may start; past AWAY_R it is over. */
export const OFFER_R = 3, AWAY_R = 12;
/** m: the heroine farther than this from his home and from where he is - he goes home unseen; she this near his home - his leaving is not started. */
export const SEEN_R = 20;
/** The great shell's turn (./landmarks.ts gardenShell `yaw`): its hollow toward the shells. */
export const SHELL_YAW = 0.4;
/** m behind the great shell's foot, where he hides; m sideways from it, where he swims out glad. */
export const BEHIND = 1.6, BESIDE = 5;

/** Where he hides: behind the great shell, as seen from the shells. */
export function hideSpot(): Place {
  const L = LANDMARKS.garden;
  return { x: L.x - Math.sin(SHELL_YAW) * BEHIND, z: L.z - Math.cos(SHELL_YAW) * BEHIND };
}
/** Where he swims out glad: beside the great shell, on the side away from Bulchik's spot, a little toward the shells. */
export function peekSpot(): Place {
  const L = LANDMARKS.garden, sx = Math.cos(SHELL_YAW), sz = -Math.sin(SHELL_YAW);
  return { x: L.x + sx * BESIDE + Math.sin(SHELL_YAW) * 1.2, z: L.z + sz * BESIDE + Math.cos(SHELL_YAW) * 1.2 };
}
/** The way from `p` to the shells' front (he faces the heroine there). */
export function faceToShells(p: Place): number {
  const f = shellsOf().front;
  return Math.atan2(f.x - p.x, f.z - p.z);
}

/** A call of `n` notes on the three shells: never the same shell twice running, at least two shells. */
export function callOf(n: number, rng: () => number): number[] {
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    const last = out[k - 1];
    const choices = [0, 1, 2].filter((i) => i !== last);
    out.push(choices[Math.min(choices.length - 1, Math.floor(rng() * choices.length))]);
  }
  return out;
}

/** home - he is home; call - hidden, singing; again - hidden, a pause before the call again; listen - hidden, her turn; glad - out, glad; out - out after it; hidden - the game over, behind the shell. */
export type EchoPhase = 'home' | 'call' | 'again' | 'listen' | 'glad' | 'out' | 'hidden';
/** Why a game is over: won, the heroine away, something else began, called home, the world left. */
export type EchoEnd = 'won' | 'away' | 'busy' | 'recalled' | 'left';

export interface EchoHost {
  /** Shell `i` sings its note and flashes. */
  sing(i: number): void;
  /** He is at `at`, looking along `face`; null - home, looking as he does there. */
  move(at: Place, face: number | null): void;
  /** His line: the ask as a game starts, the found line as he swims out. */
  say(key: 'ask' | 'found'): void;
  /** The game won: the world's mark. */
  won(): void;
}

export interface Echo {
  phase(): EchoPhase;
  /** The call of the round now, the round (0-based), how far into it she is, how many wrong orders, how many calls again. */
  state(): { round: number; seq: readonly number[]; pos: number; wrongs: number; repeats: number; end: EchoEnd | null; sung: readonly number[] };
  /** A game starts: `ask` - his line first (once a visit). */
  start(ask: boolean): void;
  /** A touch of shell `i` during a game (her turn: it counts; during his call: nothing). */
  touch(i: number): void;
  /**
   * A frame of `dt` s of game time: `fromShells` - m from the heroine to the shells' front, `unseen` - she is far from both
   * his place and his home, `busy` - a talk, a task or a scene began, `hold` - a line sounds: his call waits for its end.
   */
  update(dt: number, o: { fromShells: number; unseen: boolean; busy: boolean; hold?: boolean }): void;
  /** Home now (called to talk, the world left). */
  home(end: EchoEnd): void;
  /** Away from home: hidden or out. */
  away(): boolean;
}

export function createEcho(host: EchoHost, rng: () => number): Echo {
  let phase: EchoPhase = 'home', round = 0, pos = 0, t = 0, idle = 0, note = 0, wrongs = 0, repeats = 0, end: EchoEnd | null = null;
  let calls: number[][] = [];
  const sung: number[] = [];   // the notes of his calls this game, in order (the walkthrough names each flash)
  const seq = () => calls[round] ?? [];
  const toCall = (pause: number) => { phase = 'call'; t = -pause; note = 0; pos = 0; };
  const over = (why: EchoEnd) => { end = why; phase = 'hidden'; };
  return {
    phase: () => phase,
    state: () => ({ round, seq: seq(), pos, wrongs, repeats, end, sung }),
    away: () => phase !== 'home',
    start(ask) {
      if (phase !== 'home') return;
      calls = ROUNDS.map((n) => callOf(n, rng));
      round = 0; wrongs = 0; repeats = 0; end = null; sung.length = 0;
      const at = hideSpot();
      host.move(at, faceToShells(at));
      if (ask) host.say('ask');
      toCall(CALL_PAUSE_S);
    },
    touch(i) {
      if (phase !== 'listen') return;
      host.sing(i);
      idle = 0;
      if (seq()[pos] !== i) { wrongs++; phase = 'again'; t = 0; return; }
      if (++pos < seq().length) return;
      if (++round < ROUNDS.length) { toCall(CALL_PAUSE_S); return; }
      // the third call repeated: out beside the great shell, glad
      phase = 'glad'; t = 0; end = 'won';
      const at = peekSpot();
      host.move(at, faceToShells(at));
      host.say('found');
      host.won();
    },
    update(dt, o) {
      if (phase === 'home') return;
      if (phase === 'call' || phase === 'again' || phase === 'listen') {
        if (o.busy) over('busy');
        else if (o.fromShells > AWAY_R) over('away');
      }
      switch (phase) {
        case 'call':
          if (o.hold && note === 0) break;
          t += dt;
          while (note < seq().length && t >= note * NOTE_S) { host.sing(seq()[note]); sung.push(seq()[note]); note++; }
          if (note >= seq().length && t >= note * NOTE_S) { phase = 'listen'; idle = 0; pos = 0; }
          break;
        case 'again':
          if ((t += dt) >= AGAIN_S) { repeats++; toCall(0); }
          break;
        case 'listen':
          if ((idle += dt) >= IDLE_S) { repeats++; toCall(0); }
          break;
        case 'glad':
          if ((t += dt) >= GLAD_S) phase = 'out';
          break;
        case 'out': case 'hidden':
          if (o.unseen) { phase = 'home'; host.move(hideSpot(), null); }
          break;
      }
    },
    home(why) {
      if (phase === 'home') return;
      end = why; phase = 'home';
      host.move(hideSpot(), null);
    },
  };
}
