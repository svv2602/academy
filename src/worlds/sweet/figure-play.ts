/**
 * Pastila's figurine in the world (PLAY-62, the Sweet Land's wonder; its places and shapes: ./figure.ts). Once her chain
 * is done the figurine and her tablet stand by her on the square. As she comes near (GROW_R) the figurine grows (GROW_S of
 * game time, whatever the screen) and Pastila asks her to turn it, once a visit, on a calm screen (`pastila_figure_ask`).
 * The action button «🔄 Поверни фігурку» turns it a quarter round (TURN_S); when the side with the half of the tablet's
 * picture faces the front, the picture is whole: sparkles, a chime, Pastila claps and says `pastila_figure_done`, the
 * button is off for the visit. The tablet's picture is the day's, the figurine starts 1-3 presses away from it.
 * The world's mark `figure: matched` (src/game/marks.ts) - the book's page of what changed reads it.
 * A free play: no timer, no score, no stars, no skill, nothing wrong - a side that does not match does nothing.
 */
import * as THREE from 'three';
import { sfx, speaking } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import { offers } from '../../game/offers';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import { t, type SpokenKey } from '../../ui/strings';
import {
  FIGURE_AT, FIGURE_MARK, FIGURE_MATCHED, GROW_R, GROW_S, HALF_AT, OBSTACLES, PICTURES, SEAM, SHOW_R, SMALL, TABLE_H, TURN_AT, TURN_S,
  dayPicture, figureGeometry, frontSide, halfGeometry, startTurns,
} from './figure';
import { colliders } from './terrain';

export interface FigureHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** Pastila's chain is done. */
  readonly due: () => boolean;
  /** Pastila claps (her clip Cheer), then stands as before. */
  readonly cheer: () => void;
}

export function createFigurePlay(host: FigureHost, scope: WorldScope) {
  const { g, ws } = host;
  const day = dayKey(new Date()), picture = dayPicture(day);
  const ground = (p: { x: number; z: number }) => g.groundY(p.x, p.z);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  const figure = new THREE.Mesh(figureGeometry(), mat);
  figure.name = 'pastila-figure';
  figure.position.set(FIGURE_AT.x, ground(FIGURE_AT) + TABLE_H, FIGURE_AT.z);
  const half = new THREE.Mesh(halfGeometry(picture), mat);
  half.name = 'pastila-half';
  half.position.set(HALF_AT.x, ground(HALF_AT), HALF_AT.z);
  for (const m of [figure, half]) { m.castShadow = false; m.visible = false; g.scene.add(m); }
  let gone = false, blocked = false;
  scope.own(() => { gone = true; g.scene.remove(figure, half); figure.geometry.dispose(); half.geometry.dispose(); mat.dispose(); });

  // this visit: it grows once, Pastila asks once, it turns till the picture is whole, then rests
  let grow = 0, asked = false, matched = false, turns = startTurns(day), from = turns, turning = 0, presses = 0;
  const angle = (k: number) => (k * Math.PI) / 2;
  figure.rotation.y = angle(turns);
  figure.scale.setScalar(SMALL);
  const seam = () => new THREE.Vector3(SEAM.x, ground(FIGURE_AT) + SEAM.up, SEAM.z);
  const near = (r: number) => { const hp = g.hero.root.position; return Math.hypot(hp.x - FIGURE_AT.x, hp.z - FIGURE_AT.z) < r; };
  const whole = () => PICTURES[frontSide(turns)] === picture;
  const match = () => {
    matched = true;
    if (setMark(ws, FIGURE_MARK, FIGURE_MATCHED, day)) g.persist();
    sfx('chime');
    g.sparks.burst(seam(), '#ffd0e6', 30, 2.2);
    host.cheer();
    void g.speech.line('pastila_figure_done' as SpokenKey, 'hint', 6000, '🧁');
  };
  const turn = () => {
    if (gone || matched || turning > 0) return;
    presses++; from = turns; turns++; turning = TURN_S;
    sfx('pop');
  };
  const spot: Spot = {
    pos: new THREE.Vector3(TURN_AT.x, ground(TURN_AT), TURN_AT.z), r: TURN_AT.r, label: 'sweet_figure_turn' as never,
    on: () => host.due() && grow >= 1 && !matched && turning === 0,
    run: turn,
  };
  return {
    spot,
    update(dt: number, canMove: boolean) {
      const due = host.due(), shown = due && near(SHOW_R);
      figure.visible = half.visible = shown;
      if (!due) return;
      // she walks round them once they stand (the chain may end in this visit)
      if (!blocked) { blocked = true; colliders.push(...OBSTACLES.map((o) => ({ ...o }))); }
      // it grows as she comes near, in game time, whatever the screen
      if (grow < 1 && (grow > 0 || near(GROW_R))) {
        if (grow === 0) g.sparks.burst(seam(), '#fff0f6', 16, 1.6);
        grow = Math.min(1, grow + dt / GROW_S);
        figure.scale.setScalar(SMALL + (1 - SMALL) * (1 - (1 - grow) ** 2));
      }
      // a quarter turn in game time; the picture whole once it stands
      if (turning > 0) {
        turning = Math.max(0, turning - dt);
        const k = 1 - turning / TURN_S;
        figure.rotation.y = angle(from) + (angle(turns) - angle(from)) * (k * k * (3 - 2 * k));
        if (turning === 0 && whole()) match();
      }
      // Pastila asks once a visit, the figurine grown, on a calm screen; not on the road to what has just opened
      if (grow >= 1 && !asked && !matched && offers.may('ask') && near(GROW_R) && calmScreen(g, canMove) && !speaking()) {
        asked = true;
        void g.speech.line('pastila_figure_ask' as SpokenKey, 'hint', 6000, '🧁');
      }
    },
    /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`, kind "turn"). */
    debug: {
      state: () => ({
        due: host.due(), grown: grow >= 1, asked, turning: turning > 0, presses, front: PICTURES[frontSide(turns)], picture,
        // the presses left to the picture whole
        need: matched ? 0 : ((frontSide(turns) - PICTURES.indexOf(picture)) % 4 + 4) % 4,
        matched, mark: markOf(ws, FIGURE_MARK)?.v ?? null, shown: figure.visible && half.visible,
      }),
    },
  };
}
export type FigurePlay = ReturnType<typeof createFigurePlay>;

/**
 * The figurine as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract of the kind "turn"
 * is told in tools/world-pass.mjs, step 4e): where she stands to turn it, the action button's words, Pastila's two lines,
 * the mark it leaves, where the halves meet (for its picture).
 */
export function figureEpisode(play: FigurePlay, groundY: (x: number, z: number) => number) {
  return {
    id: FIGURE_MARK,
    kind: 'turn',
    due: () => play.debug.state().due,
    meet: { x: TURN_AT.x, z: TURN_AT.z },
    values: [FIGURE_MATCHED],
    get turnLabel() { return t('sweet_figure_turn' as never); },
    lines: { ask: 'pastila_figure_ask', done: 'pastila_figure_done' },
    look: { x: SEAM.x, y: groundY(FIGURE_AT.x, FIGURE_AT.z) + SEAM.up, z: SEAM.z },
    state: () => play.debug.state(),
  };
}
