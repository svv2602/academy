/**
 * Iskorka's lead to the grotto in the world (PLAY-58; the way, the thresholds and the course: ./grotto-lead.ts). Her
 * chain done and the grotto not found, the heroine comes near her home - out of the reach of her talk, within OFFER_R -
 * and on a calm screen for CALM_S of game time Iskorka sets off: «Пливи за мною!» (`iskorka_grotto_call`, once a visit;
 * a later lead in the visit starts with her lantern's flash). A lead over, the next may start once the heroine has swum
 * away from her home and come back.
 *
 * While she is away (the lead's condition 4 of 2026-12-04):
 * - her talk is off, and a tap on her is not mute: her call again, the same clip, no task;
 * - whatever calls her to talk calls her home first: the heroine within the reach of her talk at her home for RECALL_S
 *   (her button, the sparkles of the explorer that lead there, a walkthrough), the world's `recall()` before any talk.
 * The curtain of the grotto parts round her as round the heroine (./secrets.ts `through`); the grotto is found by the
 * heroine only, by the secret's own code. No mark, no stars, no skill of its own: what it leaves is the secret found.
 */
import * as THREE from 'three';
import { sfx, willSay } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { actionShown, cardsBusy } from '../../ui/choice-card';
import { t } from '../../ui/strings';
import { CALM_S, CATCH_R, LAG_R, LEAD_HOME, OFFER_IN, OFFER_R, TALK_R, createLead, leadWay, type LeadEnd, type LeadPhase } from './grotto-lead';
import { ZONES } from './layout';
import { FIND_R, GROTTO_FLAG, grottoOf } from './secrets';

/** Her call: said as a lead starts (once a visit) and at a tap on her while she is away. */
export const GROTTO_CALL = 'iskorka_grotto_call';
/** s of game time the heroine stays within the reach of her talk at her home before she is called home. */
export const RECALL_S = 1;
/** m: swum this far from her home after a lead, the heroine may meet the next as she comes back. */
export const REARM_R = OFFER_R + 4;
/** Her lantern's light (her shard's colour). */
const LIGHT = '#fff0a0';

export interface GrottoLeadHost {
  readonly g: Game;
  readonly ws: WorldState;
  readonly iskorka: Npc;
  /** The number of steps of her chain. */
  readonly steps: number;
  /** m over her feet: the middle of her figure (where a tap on her is measured from, her lantern's flash). */
  readonly middle: number;
}

export interface GrottoLeadPlay {
  /** She is home: her talk is on, she turns to the heroine. */
  readonly home: () => boolean;
  /** Called to talk: home at once if she is away. */
  readonly recall: () => void;
  /** Where she is while away (the curtain parts round her), null at home. */
  readonly through: () => { x: number; z: number } | null;
  /** A tap on her while she is away: her call again. True - the tap is taken. */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  update(dt: number, canMove: boolean): void;
  readonly debug: {
    state(): { due: boolean; phase: LeadPhase; home: boolean; end: LeadEnd | null; glows: number; waits: number; asked: boolean; armed: boolean;
      found: boolean; iskorka: { x: number; z: number }; middle: { x: number; y: number; z: number } };
  };
}

export function createGrottoLeadPlay(host: GrottoLeadHost, scope: WorldScope): GrottoLeadPlay {
  const { g, ws, iskorka } = host;
  const actor = iskorka.actor;
  const v = new THREE.Vector3();
  let gone = false;
  const lightAt = (p: { x: number; z: number }, n: number, speed: number) => { if (!gone) g.sparks.burst(v.set(p.x, g.groundY(p.x, p.z) + host.middle, p.z), LIGHT, n, speed); };
  const lead = createLead({
    move: (at, face) => {
      if (gone) return;
      if (face === null) { actor.root.position.copy(iskorka.pos); actor.heading = iskorka.def.heading; actor.root.rotation.y = iskorka.def.heading; return; }
      actor.root.position.set(at.x, g.groundY(at.x, at.z), at.z);
      actor.heading = face; actor.root.rotation.y = face;
    },
    glow: (at) => lightAt(at, 14, 1.2),
    pop: (from) => { lightAt(from, 20, 1.6); lightAt(LEAD_HOME, 20, 1.6); sfx('pop'); },
  });
  // the world left: quietly home, nothing more drawn or said in a world taken down
  scope.own(() => { gone = true; lead.home('left'); });

  const due = () => (ws.quests[iskorka.def.id] ?? 0) >= host.steps && ws.flags[GROTTO_FLAG] !== true;
  const fromHome = () => { const hp = g.hero.root.position; return Math.hypot(hp.x - LEAD_HOME.x, hp.z - LEAD_HOME.z); };
  /** Her clip of talk once, her lantern's flash: seen even when her call is not said now. */
  const cue = () => {
    if (actor.has('Talk') && actor.has('Idle')) actor.once('Talk', 'Idle');
    lightAt(lead.at(), 10, 1);
  };
  // her call, in her own voice; one the planner would turn away now (another line sounds) is left unsaid - the cue shows
  const call = () => { if (willSay('hint')) void g.speech.line(GROTTO_CALL, 'hint', 6000, '🐟'); };
  // this visit: the call said once; a lead over, the next only once she has swum away from her home and come back
  let asked = false, armed = true, calm = 0, atHome = 0;
  return {
    home: () => lead.phase() === 'home',
    recall: () => lead.home('recalled'),
    through: () => (lead.phase() === 'home' ? null : lead.at()),
    tap(screenDist) {
      if (lead.phase() === 'home' || g.busy) return false;
      const p = actor.root.position;
      if (screenDist(v.set(p.x, p.y + host.middle, p.z)) > (g.touch ? 64 : 44)) return false;
      cue(); call();
      return true;
    },
    update(dt, canMove) {
      const hp = g.hero.root.position;
      lead.update(dt, { x: hp.x, z: hp.z }, { found: ws.flags[GROTTO_FLAG] === true, busy: g.busy || !canMove || cardsBusy() });
      const d = fromHome();
      // called home: the heroine at her home, within the reach of her talk, a moment
      if (lead.phase() !== 'home' && d < TALK_R) { if ((atHome += dt) >= RECALL_S) { atHome = 0; lead.home('recalled'); } }
      else atHome = 0;
      if (lead.phase() === 'home' && d > REARM_R) armed = true;
      // a lead starts: due, she home, the heroine in the ring round her home, a calm screen with no button of a place
      if (!due() || lead.phase() !== 'home' || !armed || d < OFFER_IN || d > OFFER_R || !calmScreen(g, canMove) || cardsBusy() || actionShown()) { calm = 0; return; }
      if ((calm += dt) < CALM_S) return;
      calm = 0; armed = false;
      lead.start();
      if (!asked) { asked = true; call(); }
      cue();
    },
    debug: {
      state: () => {
        const p = actor.root.position, last = lead.last();
        return { due: due(), phase: lead.phase(), home: lead.phase() === 'home', end: last.end, glows: last.glows, waits: last.waits, asked, armed,
          found: ws.flags[GROTTO_FLAG] === true, iskorka: { x: p.x, z: p.z }, middle: { x: p.x, y: p.y + host.middle, z: p.z } };
      },
    },
  };
}

/**
 * The lead as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract of the kind "lead" is
 * told in tools/world-pass.mjs, step 4e): where she meets Iskorka, her home, her call, the thresholds, the shell found
 * near, a point far from all of it.
 */
export function grottoLeadEpisode(play: GrottoLeadPlay) {
  // from her home toward the turn of her way: in the ring of the offer, out of the reach of her talk
  const turn = leadWay()[1], dx = turn.x - LEAD_HOME.x, dz = turn.z - LEAD_HOME.z, l = Math.hypot(dx, dz), m = (OFFER_IN + OFFER_R) / 2;
  return {
    id: GROTTO_FLAG,
    kind: 'lead',
    due: () => play.debug.state().due,
    meet: { x: LEAD_HOME.x + (dx / l) * m, z: LEAD_HOME.z + (dz / l) * m },
    home: { ...LEAD_HOME },
    lines: { call: GROTTO_CALL },
    lag: LAG_R, catch: CATCH_R, talk: TALK_R, recall: RECALL_S,
    pearl: { ...grottoOf().pearl }, found: FIND_R,
    // the words of the action button of her talk, in the language of the page now
    get talkLabel() { return t('talk'); },
    // the middle of the square: far from her home and from the grotto
    away: { ...ZONES.square },
    state: () => play.debug.state(),
  };
}
