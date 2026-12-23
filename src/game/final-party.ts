/**
 * The party after a world's final: a flight through the rings of stars - what she likes most - as the reward of the story
 * (the audit of 2026-12-22, Д2; the customer's «все 4 пункта - да , делаем»). The Fairy Kingdom has its star flower, the
 * Enchanted Forest its leaf, the Sky Islands their paper plane (./star-flight-play.ts); a world with no flight has no party, and nothing changes in it.
 *
 * The final's last scene and its card over, the cat calls once - «Свято! Політаймо крізь зіркові кільця!» - and the
 * sparkles lead to the thing she flies from, the camera turning to them once (`camTurn`); its own button takes her up. It ends when she has landed, at the end of the
 * arc or by the cross, or when she does something else: a talk, a task, OPEN_S of a calm screen away from it (by it the
 * time stands, but no longer than LONGEST_S in all). Then comes the word of the picture (./explore-lead.ts), once.
 *
 * One thing at a time: while the party is on (`on`) nobody leads anywhere else and nobody speaks of the picture - the
 * sparkles and the nudge of a stand-still (./loop.ts), the words that wait for a quiet moment, the lead after the final
 * and the picture under the counters all ask here; a tap on the cat says the call again.
 *
 * The flight of the party pays a star a ring even when the day's first flight is flown (`pays`): a final is one in a
 * world. Of the visit, nothing in the save: the world left or the page reloaded, it is over, and her next entry has the
 * word of the picture as ever; a world finished before has no party.
 */
import * as THREE from 'three';
import { speaking } from '../core/audio';
import type { SpokenKey } from '../ui/strings';
import type { Game } from './context';
import { calmScreen } from './say-later';
import type { WorldScope } from './scope';

export const PARTY_WORD: SpokenKey = 'flight_party';
/** s of a calm screen away from the thing she flies from, and in all, after which the call is let go; m: this near it the time stands. */
export const OPEN_S = 40, LONGEST_S = 80, NEAR_M = 10;

/** `none` - there was no party; `flown` - she has flown and landed; `refused` - she did something else; `left` - the world is gone. */
export type PartyEnd = 'none' | 'flown' | 'refused' | 'left';
/** `due` - the final's last scenes; `call` - the word waits for a quiet screen; `over` - ended in this frame, the word after it not yet begun. */
type Phase = 'idle' | 'due' | 'call' | 'open' | 'air' | 'landed' | 'over';

/** The thing she flies from: where it stands, and whether she is in the air. */
export interface PartyFlight { at: THREE.Vector3; flying(): boolean }

export interface FinalParty {
  /** From the end of the final to the end of the party: no other lead, no other word. */
  on(): boolean;
  /** The final's last scenes begin: from here on nobody speaks of the picture. */
  expect(): void;
  /** They broke: as if nothing was expected. */
  cancel(): void;
  /** They are over: the call, and how the party ended. */
  begin(): Promise<PartyEnd>;
  /** Where the sparkles lead now. */
  goal(): THREE.Vector3 | null;
  /** A flight begun now is the party's own: a star a ring. */
  pays(): boolean;
  update(dt: number, canMove: boolean): void;
  state(): { phase: Phase; away: number; total: number; called: number };
  /** The walkthrough's lever (?debug): `s` more of the time she has to come. */
  skip(s: number): void;
}

/**
 * The walkthrough's lever (?debug only): held, a final has no party - as the cards and the offers held there, so no other
 * block waits it out. The blocks that watch it let it go. Never held in the game.
 */
export const partyHold = { held: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug') };

const parties = new WeakMap<Game, FinalParty>();
/** The party of the world she is in; undefined - a world with no flight. */
export const partyOf = (g: Game): FinalParty | undefined => parties.get(g);
export const partyOn = (g: Game): boolean => parties.get(g)?.on() === true;

export function createParty(g: Game, scope: Pick<WorldScope, 'own'>, flight: PartyFlight): FinalParty {
  let phase: Phase = 'idle', away = 0, total = 0, called = 0, gone = false;
  let settle: ((how: PartyEnd) => void) | null = null;
  const end = (how: PartyEnd) => { phase = 'over'; const f = settle; settle = null; f?.(how); };
  const party: FinalParty = {
    on: () => phase !== 'idle',
    expect() { if (!partyHold.held && !gone) { phase = 'due'; away = total = 0; } },
    cancel() { if (phase === 'due') phase = 'idle'; },
    begin() {
      if (gone) return Promise.resolve('left');
      if (phase !== 'due') return Promise.resolve('none');
      phase = 'call';
      return new Promise((done) => { settle = done; });
    },
    goal: () => (phase === 'call' || phase === 'open' ? flight.at : null),
    pays: () => phase === 'call' || phase === 'open',
    update(dt, canMove) {
      if (phase === 'idle' || phase === 'due') return;
      // a frame later: the word after the party has begun meanwhile, so the lead does not say its own beside it
      if (phase === 'over') { phase = 'idle'; return; }
      const quiet = calmScreen(g, canMove) && !speaking();
      if (phase === 'call' || phase === 'open') {
        if (flight.flying()) { phase = 'air'; return; }
        if (phase === 'call') {
          // the camera to where the sparkles go: they led off behind her back after the scene
          if (quiet) { phase = 'open'; called++; g.camTurn = { x: flight.at.x, z: flight.at.z }; void g.speech.line(PARTY_WORD, 'hint', 6000); }
          return;
        }
        if (g.busy) { end('refused'); return; }   // a talk, a task: her own choice, not asked twice
        if (!quiet) return;
        const p = g.hero.root.position;
        total += dt;
        if (Math.hypot(p.x - flight.at.x, p.z - flight.at.z) > NEAR_M) away += dt;
        if (away >= OPEN_S || total >= LONGEST_S) end('refused');
        return;
      }
      if (phase === 'air') { if (!flight.flying()) phase = 'landed'; return; }
      if (quiet) end('flown');   // landed: what is said of the flight (a record) first, then the word after it
    },
    state: () => ({ phase, away, total, called }),
    skip: (s) => { if (phase === 'open') { away += s; total += s; } },
  };
  parties.set(g, party);
  scope.own(() => {
    gone = true;
    if (parties.get(g) === party) parties.delete(g);
    const f = settle; settle = null; phase = 'idle';
    f?.('left');
  });
  return party;
}

/**
 * Under a cut-scene of the final, which covers the screen: she stands at `at`, her face and the camera to `to`, the thing she
 * flies from - so the picture that comes back shows it ahead with nothing in between, not the back of what the final was at.
 */
export function standFor(g: Game, at: { x: number; z: number }, to: { x: number; z: number }): void {
  const { hero, cam } = g, heading = Math.atan2(to.x - at.x, to.z - at.z);
  hero.root.position.set(at.x, g.groundY(at.x, at.z), at.z);
  hero.heading = heading; hero.root.rotation.y = heading;
  cam.yaw = heading + Math.PI;
}

/** The final's last scenes `scenes`, then the party of the world, if it has one; how it ended. */
export async function withParty(g: Game, scenes: () => Promise<unknown>): Promise<PartyEnd> {
  const party = partyOf(g);
  party?.expect();
  try { await scenes(); } catch (e) { party?.cancel(); throw e; }
  return party ? party.begin() : 'none';
}
