/**
 * Hide-and-seek with Imbir in the Sweet Land (PLAY-52; the places and the course of a game: ./hide.ts). Once his chain is
 * done and the question of his sign is settled (picked, or put off this visit - ./sign.ts; on a later visit, his remark
 * on it said), she comes near him on a calm screen and he asks for a game (`imbir_hide_ask`, once a visit): the card of a
 * choice (src/ui/choice-card.ts), «🙈 Грати» or ✕. ✕ puts it off until she comes into the world again; a game over,
 * the card comes again once she has walked away from him and come back. While he hides, his talk is off and the action
 * button says «📣 Подай знак!» anywhere in the town - any other place's button before it (the first spot of the
 * world's list).
 *
 * Found: the world's mark `hide` (src/game/marks.ts), the book's page of what changed in the worlds reads it. No timer,
 * no score, no stars, no skill.
 *
 * The card's place is shared as the sign's: the cat's card of two goals waits while the game is offered and she is near
 * Imbir (`holdCards`), and the card waits while another holds the place. The card goes, with nothing picked, once the
 * screen is busy, the buttons she may press change or she walks away from him.
 */
import * as THREE from 'three';
import { sfx, willSay } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import { offers } from '../../game/offers';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { blink, blinkState, releaseBlink } from '../../ui/blink';
import { actionShown, actionsNow, cardsBusy, cardsHeld, chooseOne, holdCards, withdrawCard } from '../../ui/choice-card';
import { t } from '../../ui/strings';
import { AWAY_R, FOUND_R, HIDE_HOME, OFFER_R, createHide, hidePlaces, type HideEnd, type HidePhase, type HidePlace } from './hide';
import { ZONES } from './layout';
import { dueHere, seenNothing } from '../../game/next-coming';

/** The world's mark of the game (src/game/marks.ts) and its value: played and found once at least. */
export const HIDE_MARK = 'hide';
export const HIDE_PLAYED = 'played';
/** s of a calm screen before the card comes (again, after it was taken away). */
const WAIT_S = 1.5;
/** m: farther than this from his home she has walked away: a game over, the card may come again as she comes back. */
const AWAY_FROM_HIM = OFFER_R + 2;
const CARD = { id: 'hideChoice', who: '🍪', cls: 'hide-card', closeId: 'hideClose' } as const;
/** The colour of the puff: icing sugar. */
const PUFF = '#ffffff';

export interface HidePlayHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** The number of steps of Imbir's chain. */
  readonly steps: number;
  readonly imbir: Npc;
  /** The question of his sign is due now and not put off, or his remark on it: the game waits for them (he says it from home). */
  readonly signWaits: () => boolean;
}

export interface HidePlay {
  /** «📣 Подай знак!» while he hides, anywhere in the town. */
  readonly spot: Spot;
  /** He is home (no game on, or it is over): his talk is on, he turns to her. */
  readonly home: () => boolean;
  update(dt: number, canMove: boolean): void;
  /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`). */
  readonly debug: {
    state(): { due: boolean; open: boolean; mark: string | null; phase: HidePhase; at: HidePlace | null; imbir: { x: number; z: number };
      blink: boolean; signs: number; end: HideEnd | null; asked: boolean; declined: boolean };
  };
}

export function createHidePlay(host: HidePlayHost, scope: WorldScope): HidePlay {
  const { g, ws, imbir } = host;
  const actor = imbir.actor;
  let gone = false;
  const puffAt = (p: { x: number; z: number }) => { if (!gone) g.sparks.burst(new THREE.Vector3(p.x, g.groundY(p.x, p.z) + 0.6, p.z), PUFF, 30, 2); };
  // his lines, each in his own voice; one the planner would turn away now (a task's or a scene's line sounds) is left
  // unsaid - the puff still shows where he is
  const said = {
    imbir_hide_go: () => { if (willSay('story')) void g.speech.line('imbir_hide_go', 'story', 0, '🍪'); },
    imbir_hide_here: () => { if (willSay('story')) void g.speech.line('imbir_hide_here', 'story', 0, '🍪'); },
    imbir_hide_found: () => { if (willSay('story')) void g.speech.line('imbir_hide_found', 'story', 0, '🍪'); },
  };
  const hide = createHide({
    move: (at) => {
      if (gone) return;
      if (at) {
        actor.root.position.set(at.x, g.groundY(at.x, at.z), at.z);
        actor.heading = at.face; actor.root.rotation.y = at.face;
      } else {
        actor.root.position.copy(imbir.pos);
        actor.heading = imbir.def.heading; actor.root.rotation.y = imbir.def.heading;
      }
    },
    puff: (at) => { puffAt(at); sfx('pop'); },
    say: (key) => { if (!gone) said[key](); },
    cheer: () => { if (!gone && actor.has('Cheer') && actor.has('Idle')) actor.once('Cheer', 'Idle'); },
    blink: (ms) => { if (!gone) blink(ms); },
    found: () => { if (setMark(ws, HIDE_MARK, HIDE_PLAYED, dayKey(new Date()))) g.persist(); },
  }, hidePlaces());
  // the world left: over, quietly - nothing more is drawn or said in a world taken down
  scope.own(() => { gone = true; hide.stop('left'); holdCards(CARD.id, false); withdrawCard(CARD.id); });

  const due = () => (ws.quests[imbir.def.id] ?? 0) >= host.steps;
  const fromHim = () => { const hp = g.hero.root.position; return Math.hypot(hp.x - HIDE_HOME.x, hp.z - HIDE_HOME.z); };
  // this visit: asked once (the card may come again silently), ✕ puts it off till the next visit; a game over, the card
  // comes again only once she has walked away from him and come back (`armed`)
  let open = false, asked = false, declined = false, armed = true, calm = 0, actionsAt = '';
  const seen = seenNothing();
  const offer = () => {
    open = true; actionsAt = actionsNow();
    if (!asked) { asked = true; void g.speech.line('imbir_hide_ask', 'hint', 6000, '🍪'); }
    void chooseOne(CARD, [{ id: 'hide_play', icon: '🙈', text: t('sweet_hide_play') }]).then((i) => {
      open = false;
      if (i === -2) { calm = 0; return; }        // taken away: again at the next calm moment
      if (i < 0) { declined = true; return; }    // ✕: the game waits for the next visit
      armed = false;
      hide.start(Math.random());
    });
  };
  const spot: Spot = {
    pos: new THREE.Vector3(ZONES.town.x, g.groundY(ZONES.town.x, ZONES.town.z), ZONES.town.z), r: AWAY_R, label: 'sweet_hide_sign',
    on: () => hide.phase() === 'hidden',
    run: () => hide.sign(),
  };
  return {
    spot,
    home: () => hide.phase() === 'home',
    update(dt, canMove) {
      const hp = g.hero.root.position;
      // a game on: over when something else begins - a scene, a task, a conversation, a card of another
      hide.update(dt, { x: hp.x, z: hp.z }, g.busy || !canMove || cardsBusy());
      const near = fromHim() < OFFER_R;
      // its chain ended by him: the card not at once but at her next coming (the customer's word of 2026-12-15 on the queen)
      if (dueHere(seen, due(), fromHim() <= AWAY_FROM_HIM)) armed = false;
      if (fromHim() > AWAY_FROM_HIM && hide.phase() === 'home') armed = true;
      const offerDue = due() && hide.phase() === 'home' && armed && !declined && !host.signWaits() && offers.may('ask');
      // the cat's card of goals gives way while the game is offered and she is near him
      holdCards(CARD.id, offerDue && near);
      const quiet = calmScreen(g, canMove);
      if (open) {
        // the card goes with nothing picked once the screen is busy, what she may press changes, or she walks away
        if (!quiet || actionsNow() !== actionsAt || fromHim() > OFFER_R + 1) withdrawCard(CARD.id);
        return;
      }
      if (!offerDue || !near || !quiet || cardsBusy() || cardsHeld(CARD.id) || actionShown()) { calm = 0; return; }
      if ((calm += dt) >= WAIT_S) offer();
    },
    debug: {
      state: () => {
        const p = actor.root.position, last = hide.last();
        return { due: due(), open, mark: markOf(ws, HIDE_MARK)?.v ?? null, phase: hide.phase(), at: hide.at(), imbir: { x: p.x, z: p.z },
          blink: blinkState.on, signs: last.signs, end: last.end, asked, declined };
      },
    },
  };
}

/**
 * The game as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract of the kind "seek" is
 * told in tools/world-pass.mjs, step 4e): where she meets him for the card, its card and choice, the mark it leaves,
 * his lines, how near she finds him, a point out of the town where a game ends.
 */
export function hideEpisode(play: HidePlay) {
  // between him and the middle of the town: out of his talk's reach (its button would hold the card back), within the
  // reach of his offer
  const dx = ZONES.town.x - HIDE_HOME.x, dz = ZONES.town.z - HIDE_HOME.z, l = Math.hypot(dx, dz), m = (OFFER_R + 3) / 2;
  return {
    id: HIDE_MARK,
    kind: 'seek',
    due: () => play.debug.state().due,
    meet: { x: HIDE_HOME.x + (dx / l) * m, z: HIDE_HOME.z + (dz / l) * m },
    home: { ...HIDE_HOME },
    card: `#${CARD.id}`, close: `#${CARD.closeId}`, choices: ['#hide_play'], values: [HIDE_PLAYED],
    // the words of the action button while he hides, in the language of the page now
    get signLabel() { return t('sweet_hide_sign'); },
    lines: { ask: 'imbir_hide_ask', go: 'imbir_hide_go', here: 'imbir_hide_here', found: 'imbir_hide_found' },
    found: FOUND_R,
    away: { x: ZONES.town.x + AWAY_R + 3, z: ZONES.town.z },
    state: () => play.debug.state(),
    // the dim of the next game held at its middle for a picture (true), let go (false)
    holdBlink: (on: boolean) => { if (on) blinkState.hold = true; else releaseBlink(); },
  };
}
