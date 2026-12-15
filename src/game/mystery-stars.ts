import * as THREE from 'three';
import { speaking, willSay } from '../core/voice';
import { LEVELS, recordTask, levelFor } from './skills';
import { typeOf } from './tasks';
import { SKILL, answerOf } from './taskviews/panel';
import { mixWide } from './wide';
import { countMystery } from './explore';
import { tellOnce } from './pip-told';
import { starLabel } from './star-label';
import type { Game } from './context';
import type { Spot } from './player';
import { playScene, type Stage } from './stage';
import { MYSTERY_COLOR, MYSTERY_REWARDS, MYSTERY_COUNT, MYSTERY_STAR, blueStep, dailyStars, englishStars, mysteryOf, type MysteryStar, type MysteryState } from './mystery';
import { countGold, grantEarned } from './wardrobe';
import type { Save, WorldState } from '../core/save';
import { dayKey } from './playtime';

/**
 * The mysterious stars in the world played (./mystery.ts is the rule): drawn as one instanced mesh, each with its spot
 * ("open"); the cat says once a day that new ones came. Made anew for every world entered (src/game/context.ts `enter`),
 * taken out of the scene with it (src/game/travel.ts).
 *
 * `mysteryHold`: the walkthrough's own lever (window.__game.mystery, ?debug only, src/game/debug.ts). Held, a world shows
 * no mysterious stars (the pieces of the walkthrough play the same whatever the real date, R61); `day` sets the day
 * they are of (the block "mystery" lets the hold go and walks through the days). `all`: every place of the world has its
 * star, not the ten of the day - the worst case the measure of the draw calls takes (tools/*-grey.mjs --budget).
 */
export const mysteryHold: { held: boolean; day: string | null; all: boolean } = { held: false, day: null, all: false };

/** m: how near she must be for the number over a star to show. */
const LABEL_R = 14;
/** m: how near the heroine opens a star. */
export const MYSTERY_SPOT_R = 1.8;
const { float: FLOAT, scale: SCALE, bob: BOB } = MYSTERY_STAR;

export interface MysteryInWorld {
  /** The spots of today's unsolved stars ("open"), joined to the world's in the frame (src/game/loop.ts). */
  readonly spots: readonly Spot[];
  /** Today's stars, solved or not, with where each floats (the walkthrough, the book). */
  readonly today: readonly (MysteryStar & { pos: THREE.Vector3; solved: boolean })[];
  /** Where today's unsolved stars float: the same array and vectors every call (the compass and the glimmer of the shop's supplies). */
  unsolved(): readonly THREE.Vector3[];
  /** A frame: they turn, bob and glow; a new day (midnight, or the lever) puts them at its places. */
  update(time: number, canMove: boolean): void;
  /** Whether the stars are drawn this frame: always, or with `showR` (WorldDef.mystery) only while an unsolved one is that near her. */
  readonly drawn: boolean;
  /** Takes them out of the scene (leaving the world). */
  dispose(): void;
}

/** What of the game the stars use; read live through it. */
export type MysteryHost = Pick<Game, 'scene' | 'save' | 'ws' | 'world' | 'ground' | 'groundY' | 'hero' | 'cam' | 'speech' | 'sparks'
  | 'task' | 'hooksFor' | 'plan' | 'rng' | 'addStars' | 'above' | 'praise' | 'persist'> & Partial<Pick<Game, 'onWorld'>>;

/**
 * The material of the mysterious stars, lit: its glow the colour of each star - the instance colour multiplies the
 * emissive too (three.js defines USE_COLOR, not USE_INSTANCING_COLOR, for the fragment of an instance colour).
 */
function starMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.35 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n  totalEmissiveRadiance *= vColor;\n#endif');
  };
  m.customProgramCacheKey = () => 'mystery-star';
  return m;
}

/**
 * The stars of the world `g.world` (none if it names no places, or while the lever holds them). `geo`: the star of the
 * shared load; `stage`: a stage of this entry into the world (src/game/context.ts `createStage`); `now`: the clock;
 * `quiet`: can the cat say a hint now - nothing sounds and the planner would let one start (src/core/voice.ts).
 */
/**
 * A star solved: counted once per star and day (a solved star opened again the same day adds nothing) - the world's
 * count, and a blue (English) or a red one towards the winged shoes (./wardrobe.ts countGold, step 1в). False - it was solved already.
 */
export function markSolved(save: Save, ws: WorldState, state: MysteryState, star: Pick<MysteryStar, 'id' | 'kind'>): boolean {
  if (state.solved.includes(star.id)) return false;
  countMystery(ws);
  state.solved.push(star.id);
  if (star.kind === 'blue' || star.kind === 'red') { countGold(save); grantEarned(save); }
  return true;
}

export function createMystery(g: MysteryHost, geo: THREE.BufferGeometry | null, stage: () => Stage, now: () => number = Date.now,
  quiet: () => boolean = () => !speaking() && willSay('hint')): MysteryInWorld {
  const def = g.world.mystery;
  const day = () => mysteryHold.day ?? dayKey(new Date(now()));
  const spots: Spot[] = [], unsolvedPos: THREE.Vector3[] = [];
  let shown: (MysteryStar & { pos: THREE.Vector3; solved: boolean })[] = [];
  let shownDay = '', shownAll = false, shownEnglish = false;
  /** The stars of the lever `all`: every place, the kinds in turn. */
  const everyPlace = (n: number): MysteryStar[] => Array.from({ length: n }, (_, i) => ({ id: i, spot: i, kind: (['green', 'red', 'green'] as const)[i % 3], step: i % 3 === 0 ? 'add' : i % 3 === 1 ? 'sub' : 'pattern' }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sv = new THREE.Vector3(), colour = new THREE.Color();
  // The mesh is made at once whenever the world has places, held or not: the scene of a world is the same at every entry
  // into it (tools/worlds.mjs compares the first world built again with the first time); nothing is drawn while count is 0.
  let mesh: THREE.InstancedMesh | null = null;
  const cap = Math.max(MYSTERY_COUNT, def?.spots.length ?? 0);    // the lever `all` draws every place
  if (def && geo) {
    mesh = new THREE.InstancedMesh(geo, starMaterial(), cap);
    mesh.name = 'mystery-stars';
    mesh.frustumCulled = false;      // ten small stars across the valley: culling them would cost more than it saves
    mesh.castShadow = false;
    for (let i = 0; i < cap; i++) mesh.setColorAt(i, colour.set('#ffffff'));   // the colour attribute from the start: one program
    mesh.count = 0;
    g.scene.add(mesh);
  }
  let opening = false, gone = false;
  // the number of stars each star gives, written over it, shown as she comes near (A5a)
  let labels: (THREE.Sprite | null)[] = [];
  const dropLabels = () => { for (const l of labels) if (l) { g.scene.remove(l); l.material.dispose(); } labels = []; };

  /**
   * The stars of the day `d` at their places, their colours set per day. Once she has met Pip, and while English is on,
   * two of them are blue (Season 2, part I; ./mystery.ts `englishStars`): the same places, other kinds.
   */
  function place(d: string) {
    shownDay = d; shownAll = mysteryHold.all; shownEnglish = englishStars(g.save);
    const state = mysteryOf(g.ws, d);
    shown = def ? (shownAll ? everyPlace(def.spots.length) : dailyStars(g.world.id, d, def.spots.length, shownEnglish)).map((s) => {
      const p = { ...def.spots[s.spot] };
      g.ground.resolve(p, 0.6);
      return { ...s, pos: new THREE.Vector3(p.x, g.groundY(p.x, p.z) + FLOAT, p.z), solved: state.solved.includes(s.id) };
    }) : [];
    dropLabels();
    labels = shown.map((s) => { const l = starLabel(MYSTERY_REWARDS[s.kind], MYSTERY_COLOR[s.kind]); if (l) { l.visible = false; g.scene.add(l); } return l; });
    if (mesh) mesh.count = shown.length;
    shown.forEach((s, i) => mesh?.setColorAt(i, colour.set(MYSTERY_COLOR[s.kind])));
    if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
    spots.length = 0;
    for (const s of shown) spots.push({ pos: s.pos, r: MYSTERY_SPOT_R, label: 'mystery_open', on: () => !s.solved && !opening, run: () => { void open(s); } });
    refreshUnsolved();
  }

  const refreshUnsolved = () => { unsolvedPos.length = 0; for (const s of shown) if (!s.solved) unsolvedPos.push(s.pos); };

  async function open(s: (typeof shown)[number]) {
    if (s.solved || opening) return;
    opening = true;
    try {
      await playScene(stage(), `mystery ${s.id}`, async () => {
        g.cam.focus = g.above(s.pos, -0.4);
        await g.speech.line('mystery_found', 'story');
        // the first blue star of the game: Pip says it is for her, the cat what these stars are (lines of step 2,
        // season2-lines §3: pip_star, cat_star_gold) - once, before its task
        if (s.kind === 'blue' && tellOnce(g.save, 'pip_cat_star')) {
          g.persist();
          await g.speech.english('pip_star', '🐦');
          await g.speech.line('pip_cat_star', 'story');
        }
        // a blue star plays the weakest of the open English skills (step 3, ./mystery.ts blueStep), chosen as it opens; a red one
        // a step above her level, to the top of its skill (A5a)
        const step = s.kind === 'blue' ? blueStep(g.save, s.step, g.rng) : s.step;
        const type0 = typeOf(step, 1), skill = SKILL[type0], own = levelFor(g.save, skill);
        const level = s.kind === 'red' ? Math.min(own + 1, LEVELS[skill]?.[1] ?? own) : own;
        // on the top level of addition and take away, every other time an example in breadth (LEARN-27, ./wide.ts);
        // the type is chosen as the task opens: a task turned away takes no turn
        // the world may play the star in its own world instead of the panel (MysteryDef.play, A5d); null - the panel, as always
        const res = await g.task(() => def?.play?.({ ...s, step }, level) ?? (() => { const type = mixWide(g.save, skill, typeOf(step, level), g.rng); return g.plan.runTask(type, level, g.hooksFor('🐱'), g.rng); })());
        if (!res.solved) { void g.speech.line('mystery_wait', 'story'); return; }      // closed: it waits, nothing is taken
        recordTask(g.save, skill, res.wrong, res.helped === true, answerOf(res));   // with the hint or a helper: no level up
        const state = mysteryOf(g.ws, shownDay);
        // counted once per star and day: a solved star opened again the same day (the flowers moved when English goes off) adds nothing
        markSolved(g.save, g.ws, state, s);
        s.solved = true;
        refreshUnsolved();
        g.sparks.burst(g.above(s.pos, 0), MYSTERY_COLOR[s.kind], 36, 4);
        // MYSTERY_REWARDS, literals as src/game/no-penalties.test.ts reads them: the colour is the difficulty, the number is over the star
        if (s.kind === 'red') g.addStars(25, g.above(g.hero.root.position, 1.4));
        else if (s.kind === 'blue') g.addStars(15, g.above(g.hero.root.position, 1.4));
        else g.addStars(10, g.above(g.hero.root.position, 1.4));
        await g.speech.line('mystery_won', 'story');
        await g.praise();
      });
    } finally { opening = false; }
  }

  const hidden = () => mysteryHold.held || !def;
  // m: with a `showR`, the stars are drawn only while an unsolved one is this near her - one draw call less everywhere
  // else (a world close to its budget of draw calls, TECH-06); the compass and the glimmer read unsolved() all the same
  const showR = def?.showR;
  let drawn = true;
  const near = () => {
    const h = g.hero.root.position;
    return shown.some((s) => !s.solved && Math.hypot(s.pos.x - h.x, s.pos.z - h.z) < showR!);
  };
  if (!hidden()) place(day());

  return {
    spots,
    get today() { return shown; },
    get drawn() { return !!mesh && drawn && shown.length > 0; },
    unsolved: () => unsolvedPos,
    update: (time, canMove) => {
      if (gone) return;
      if (hidden()) { if (shown.length) { shown = []; spots.length = 0; refreshUnsolved(); if (mesh) mesh.count = 0; dropLabels(); } return; }      // the numbers go with them: five sprites left in the scene made a world built again differ from the first time
      const d = day();
      // a new day, the lever, or the golden stars come or gone (Pip met; the parent turned English on or off)
      if (d !== shownDay || mysteryHold.all !== shownAll || englishStars(g.save) !== shownEnglish || (!shown.length && def)) place(d);
      if (!mesh) return;
      drawn = showR === undefined || near();
      mesh.visible = drawn;
      shown.forEach((s, i) => {
        if (s.solved) { mesh!.setMatrixAt(i, m4.compose(s.pos, q.identity(), sv.setScalar(0))); return; }
        s.pos.y = g.groundY(s.pos.x, s.pos.z) + FLOAT + (0.5 + 0.5 * Math.sin(time * 1.8 + i)) * BOB;
        mesh!.setMatrixAt(i, m4.compose(s.pos, q.setFromAxisAngle(up, time * 1.2 + i), sv.setScalar(SCALE * (1 + 0.08 * Math.sin(time * 4 + i)))));
      });
      mesh.instanceMatrix.needsUpdate = true;
      const hp = g.hero.root.position;
      // one number at a time - the nearest star's: every sprite is a draw call, and the worlds' budgets have none to spare
      let nearest = -1, best = LABEL_R;
      shown.forEach((s, i) => {
        const d = Math.hypot(s.pos.x - hp.x, s.pos.z - hp.z);
        if (drawn && !s.solved && labels[i] && d < best) { best = d; nearest = i; }
      });
      shown.forEach((s, i) => {
        const l = labels[i];
        if (!l) return;
        l.visible = i === nearest;
        if (l.visible) l.position.set(s.pos.x, s.pos.y + 0.95, s.pos.z);
      });
      // the line of the day: once a day per world, the first time she is free to move while some star waits - and the
      // cat can say it. The line is a hint: the planner turns away one that comes while another line sounds or a task
      // is open, and a day marked as told then would never hear of its stars (seen in the whole session of the
      // walkthrough, 2026-12-02). So the day is told only when the line starts; until then it waits for a quiet moment.
      const state = mysteryOf(g.ws, shownDay);
      if (canMove && !state.told && unsolvedPos.length && quiet()) g.speech.later('mystery_day', 4000, { life: 20, offer: 'word', then: (said) => { if (said) { state.told = true; g.persist(); } } });
    },
    dispose: () => {
      gone = true;
      dropLabels();
      if (mesh) { g.scene.remove(mesh); (mesh.material as THREE.Material).dispose(); mesh.dispose(); mesh = null; }
      spots.length = 0; unsolvedPos.length = 0;
    },
  };
}
