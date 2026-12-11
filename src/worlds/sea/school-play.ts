/**
 * The school of the sea in the world (src/game/school.ts; the customer's «школу пробуем на море» of 2026-12-11, its
 * answers of the same day: the teacher Pantsyr, the reward «Как предложено», the report card a page of the book's shelf):
 * the board, the desks and the bell of ./school-look.ts at SCHOOL (./layout.ts); the bell's button «Урок» plays a lesson
 * as a scene of the world (the controls held, the task panel over it, the dots of its tasks over the task as the
 * board's). Pantsyr's voice teaches; the first lesson of a day ends with the seal, a star and a card of the sea's nature -
 * its picture large over the game while he tells it - every other with his word of learning more.
 *
 * The cat says once a visit, as she first comes by a school with no lesson played, what it is.
 */
import * as THREE from 'three';
import type { Game } from '../../game/context';
import type { Stage } from '../../game/stage';
import { playScene } from '../../game/stage';
import type { Spot } from '../../game/player';
import { SCHOOL_CARDS, runLesson, schoolOf } from '../../game/school';
import { boardDots } from '../../ui/trainer';
import { artNow, artOf } from '../../ui/book-art';
import { showArt } from '../../ui/drawing-view';
import { t, type SpokenKey } from '../../ui/strings';
import { SCHOOL } from './layout';
import { buildSchool } from './school-look';

/** m: the bell's button; the cat's word of the school within HI_R of its middle. */
export const BELL_R = 1.8, HI_R = 8;
const WORLD = 'sea', TEACHER = '🐢';

export interface SeaSchool {
  spot: Spot;
  update(): void;
  /** What the walkthrough reads (?debug). */
  debug(): { at: { x: number; z: number }; bell: { x: number; z: number }; on: boolean; lessons: number; days: string[]; cards: string[]; said: boolean; last: string | null };
}

export function createSeaSchool(g: Game, stage: Stage): SeaSchool {
  const look = buildSchool();
  look.root.position.set(SCHOOL.x, g.groundY(SCHOOL.x, SCHOOL.z), SCHOOL.z);
  look.root.rotation.y = SCHOOL.facing;
  g.scene.add(look.root);
  look.root.updateMatrixWorld(true);
  g.ground.block(SCHOOL.x, SCHOOL.z, 1.4);
  look.show(SCHOOL.x, SCHOOL.z);
  const bell = new THREE.Vector3(look.bellAt.x, g.groundY(look.bellAt.x, look.bellAt.z), look.bellAt.z);
  let said = false, on = false, last: string | null = null;

  const lesson = () => playScene(stage, 'sea school', async () => {
    on = true;
    g.cam.focus = g.above(look.root.position, 1.4);
    await g.speech.line('pantsyr_school_start', 'story', 0, TEACHER);
    last = await runLesson(g, WORLD, TEACHER, {
      progress: (done, of) => boardDots(done, of),
      paid: async (card) => {
        boardDots(null);
        await g.speech.line('pantsyr_school_seal', 'story', 0, TEACHER);
        const c = SCHOOL_CARDS[WORLD].find((x) => x.id === card);
        if (!c) return;
        await g.speech.line('pantsyr_school_card', 'story', 0, TEACHER);
        // the card's picture large while he tells it (none without network and not kept: his word alone)
        const img = (await artOf(c.picture)) ? artNow(c.picture) : null;
        if (img) showArt(img, c.picture);
        await g.speech.line(`pantsyr_card_${c.id}` as SpokenKey, 'story', 0, TEACHER);
      },
      again: () => { boardDots(null); return g.speech.line('pantsyr_school_again', 'story', 0, TEACHER); },
    });
  }).finally(() => { boardDots(null); g.cam.focus = null; on = false; });

  return {
    spot: { pos: bell, r: BELL_R, label: 'sea_school', on: () => !on && !g.busy, run: () => { void lesson(); } },
    update() {
      const p = g.hero.root.position;
      look.show(p.x, p.z);
      if (!said && !g.busy && schoolOf(g.save, WORLD).lessons === 0 && Math.hypot(p.x - SCHOOL.x, p.z - SCHOOL.z) < HI_R) {
        said = true;
        void g.speech.line('sea_school_hi', 'hint', 5000);
      }
    },
    debug: () => {
      const m = schoolOf(g.save, WORLD);
      return { at: { x: SCHOOL.x, z: SCHOOL.z }, bell: { x: bell.x, z: bell.z }, on, lessons: m.lessons, days: [...m.days], cards: [...m.cards], said, last };
    },
  };
}

/**
 * The school as an episode of the world's walkthrough (tools/world-pass.mjs step 4e, kind "school"): at `meet` - the
 * bell - the action button `lessonLabel`; `lines` - Pantsyr's words of a lesson; state() - SeaSchool.debug().
 */
export function schoolEpisode(school: SeaSchool) {
  const d = school.debug();
  return {
    id: 'school',
    kind: 'school',
    due: () => true,
    meet: { x: d.bell.x, z: d.bell.z },
    get lessonLabel() { return t('sea_school'); },
    lines: { start: 'pantsyr_school_start', seal: 'pantsyr_school_seal', card: 'pantsyr_school_card', again: 'pantsyr_school_again', hi: 'sea_school_hi' },
    state: () => school.debug(),
  };
}
