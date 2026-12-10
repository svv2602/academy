import * as THREE from 'three';
import { clipFor, speaking, willSay } from '../core/voice';
import { recordTask, levelFor } from './skills';
import { typeOf } from './tasks';
import { SKILL, answerOf, showTask } from './taskviews/panel';
import { mixWide } from './wide';
import { countMystery } from './explore';
import { giveStardust } from './stardust';
import { tellOnce } from './pip-told';
import type { Game } from './context';
import type { Spot } from './player';
import { playScene, type Stage } from './stage';
import { MYSTERY_COLOR, MYSTERY_COUNT, MYSTERY_KINDS, MYSTERY_STAR, dailyStars, goldStep, goldStars, mysteryOf, type MysteryStar, type MysteryState } from './mystery';
import { countGold, grantEarned } from './wardrobe';
import type { Save, WorldState } from '../core/save';
import { dayKey } from './playtime';
import { dailyScrolls, scrollScope, scrollTask, scrollsOf, scrollsOn, textOf, type Scroll, type ScrollSave } from './scrolls';
import type { WorldScope } from './scope';
import { TRAIL_FOUND, TRAIL_R, startTrail, trailHint, trailLine, trailOf, trailPlaces } from './star-trail';
import { COLLECT_KINDS, setKindsOf } from './collections';
import { addToStash, leastInStash } from './stash';
import { EN } from '../s2/strings-en';
import type { SpokenKey } from '../ui/strings';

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

/** m: how near the heroine opens a star. */
export const MYSTERY_SPOT_R = 1.8;
const { float: FLOAT, scale: SCALE, bob: BOB } = MYSTERY_STAR;

export interface MysteryInWorld {
  /** The spots of today's unsolved stars ("open"), joined to the world's in the frame (src/game/loop.ts). */
  readonly spots: readonly Spot[];
  /** Today's stars, solved or not, with where each floats (the walkthrough, the book). */
  readonly today: readonly (MysteryStar & { pos: THREE.Vector3; solved: boolean })[];
  /** Today's scrolls (PLAY-42, ./scrolls.ts): those not found yet, where each lies (the walkthrough). */
  readonly scrolls: readonly (Scroll & { pos: THREE.Vector3 })[];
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

/** m over the grass a scroll floats, and how much it bobs. */
const SCROLL_FLOAT = 0.45, SCROLL_BOB = 0.08;
/** A scroll: paper rolled, a red band round its middle - one geometry, its colours by vertex. */
function scrollGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.13, 0.13, 0.6, 14, 10);
  geo.rotateZ(Math.PI / 2);
  const pos = geo.getAttribute('position'), colours: number[] = [], paper = new THREE.Color('#f6e7b8'), band = new THREE.Color('#e0484f');
  for (let i = 0; i < pos.count; i++) { const c = Math.abs(pos.getX(i)) < 0.07 ? band : paper; colours.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geo;
}
/** m over the grass the gift of the adventure floats. */
const GIFT_FLOAT = 0.55;
/** The gift of Pip's adventure: a red box, a golden ribbon round it both ways - one geometry, its colours by vertex. */
function giftGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.42, 0.38, 0.42, 6, 1, 6);
  const pos = geo.getAttribute('position'), colours: number[] = [], box = new THREE.Color('#e5484f'), ribbon = new THREE.Color('#ffd23f');
  for (let i = 0; i < pos.count; i++) { const c = Math.abs(pos.getX(i)) < 0.05 || Math.abs(pos.getZ(i)) < 0.05 ? ribbon : box; colours.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geo;
}
/** The scroll whose signpost stands now, per game: undone when the world is left (`g.onWorld`, registered once a game). */
const scrollRun = new WeakMap<object, WorldScope>();
const watching = new WeakSet<object>();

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
 * count, the star dust, and a golden one towards the winged shoes (./wardrobe.ts countGold, step 1в). True - the first
 * star dust of the game (its word is said).
 */
export function markSolved(save: Save, ws: WorldState, state: MysteryState, star: Pick<MysteryStar, 'id' | 'kind'>): boolean {
  if (state.solved.includes(star.id)) return false;
  countMystery(ws);
  const dust = giveStardust(save, ws);
  state.solved.push(star.id);
  if (star.kind === 'gold') { countGold(save); grantEarned(save); }
  return dust;
}

export function createMystery(g: MysteryHost, geo: THREE.BufferGeometry | null, stage: () => Stage, now: () => number = Date.now,
  quiet: () => boolean = () => !speaking() && willSay('hint')): MysteryInWorld {
  const def = g.world.mystery;
  const day = () => mysteryHold.day ?? dayKey(new Date(now()));
  const spots: Spot[] = [], unsolvedPos: THREE.Vector3[] = [];
  let shown: (MysteryStar & { pos: THREE.Vector3; solved: boolean })[] = [];
  let shownDay = '', shownAll = false, shownGold = false;
  /** The stars of the lever `all`: every place, the kinds in turn. */
  const everyPlace = (n: number): MysteryStar[] => Array.from({ length: n }, (_, i) => ({ id: i, spot: i, kind: MYSTERY_KINDS[i % 3], step: i % 3 === 0 ? 'add' : i % 3 === 1 ? 'sub' : 'pattern' }));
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
  // the scrolls of the day (PLAY-42): at most two, one draw call; made only in a world with places of reading
  let scrolls: (Scroll & { pos: THREE.Vector3 })[] = [];
  let scrollMesh: THREE.InstancedMesh | null = null;
  const places = g.world.readPlaces ?? [];
  if (def && places.length) {
    scrollMesh = new THREE.InstancedMesh(scrollGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#3a2a10', emissiveIntensity: 0.35 }), 2);
    scrollMesh.name = 'scrolls';
    scrollMesh.frustumCulled = false;
    scrollMesh.castShadow = false;
    scrollMesh.count = 0;
    g.scene.add(scrollMesh);
  }
  // the gift of the day's adventure (./star-trail.ts): one box, shown while it waits at its place
  let gift: THREE.Vector3 | null = null, giftMesh: THREE.Mesh | null = null;
  if (def && places.length >= 2) {
    giftMesh = new THREE.Mesh(giftGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: '#402010', emissiveIntensity: 0.4 }));
    giftMesh.name = 'trail-gift';
    giftMesh.visible = false;
    giftMesh.castShadow = false;
    g.scene.add(giftMesh);
  }
  // a tap on Pip while the gift waits: his hint again, in English (./star-trail.ts `trailHint`)
  const hintAgain = () => {
    const t = trailOf(g.ws, shownDay), id = t && !t.found && gift && g.save.english !== false ? trailLine(g.world.id, t.place, true) : null;
    if (!id || !EN.has(id)) return false;
    void g.speech.english(id, '🐦');
    return true;
  };
  if (giftMesh) trailHint.again = hintAgain;
  if (g.onWorld && !watching.has(g)) {
    watching.add(g);
    g.onWorld((now) => { if (now === 'leave') scrollRun.get(g)?.dispose(); });
  }


  /**
   * The stars of the day `d` at their places, their colours set per day. Once she has met Pip, and while English is on,
   * three of them are golden (Season 2, part I; ./mystery.ts `goldStars`): the same places, other kinds.
   */
  function place(d: string) {
    shownDay = d; shownAll = mysteryHold.all; shownGold = goldStars(g.save);
    const state = mysteryOf(g.ws, d);
    shown = def ? (shownAll ? everyPlace(def.spots.length) : dailyStars(g.world.id, d, def.spots.length, shownGold)).map((s) => {
      const p = { ...def.spots[s.spot] };
      g.ground.resolve(p, 0.6);
      return { ...s, pos: new THREE.Vector3(p.x, g.groundY(p.x, p.z) + FLOAT, p.z), solved: state.solved.includes(s.id) };
    }) : [];
    if (mesh) mesh.count = shown.length;
    shown.forEach((s, i) => mesh?.setColorAt(i, colour.set(MYSTERY_COLOR[s.kind])));
    if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
    spots.length = 0;
    for (const s of shown) spots.push({ pos: s.pos, r: MYSTERY_SPOT_R, label: 'mystery_open', on: () => !s.solved && !opening, run: () => { void open(s); } });
    placeScrolls(d);
    placeGift();
    refreshUnsolved();
  }

  /** The scrolls of day `d` not found yet, at their places (none before Pip, with the lever `all`, or in a world without places of reading). */
  function placeScrolls(d: string) {
    const found = scrollsOf(g.ws, d).found;
    scrolls = def && scrollMesh && scrollsOn(g.save) && !shownAll ? dailyScrolls(g.world.id, d, def.spots.length, places).filter((sc) => !found.includes(sc.id)).map((sc) => {
      const p = { ...def.spots[sc.spot] };
      g.ground.resolve(p, 0.6);
      return { ...sc, pos: new THREE.Vector3(p.x, g.groundY(p.x, p.z) + SCROLL_FLOAT, p.z) };
    }) : [];
    if (scrollMesh) scrollMesh.count = scrolls.length;
    for (const sc of scrolls) spots.push({ pos: sc.pos, r: MYSTERY_SPOT_R, label: 'scroll_open', on: () => !opening && scrolls.includes(sc), run: () => { void openScroll(sc); } });
  }

  /**
   * A scroll opened: once a game the cat tells what scrolls are; on levels 1-2 of `read` it is read on the panel, on 3-5
   * a signpost stands by it (two in a row on level 5) and she walks where it says. Found - its stars, and it is gone for
   * the day; closed or left - it waits.
   */
  async function openScroll(sc: (typeof scrolls)[number]) {
    if (opening || !scrolls.includes(sc)) return;
    opening = true;
    try {
      const s = g.save as ScrollSave, level = levelFor(s, 'read');
      // taken when wanted: the signpost's module needs a page, and the tests of the stars read this file without one
      const { runSignpost, READ_PICTURE } = await import('./signpost-world');
      let solved = false;
      await playScene(stage(), `scroll ${sc.id}`, async () => {
        g.cam.focus = g.above(sc.pos, -0.3);
        // told once a game, only when the planner would start it now: a word turned away would be lost and marked told
        if (!s.scrollTold && willSay('story')) { s.scrollTold = true; g.persist(); await g.speech.line('cat_scroll_first', 'story'); }
        if (level > 2) return;
        const spec = scrollTask(level, sc, places, g.rng, READ_PICTURE);
        const res = await g.task(() => showTask(spec, g.hooksFor('🐱')));
        g.plan.done(spec, res);
        if (!res.solved) return;
        recordTask(s, 'read', res.wrong, res.helped === true, { type: 'scroll', ...answerOf(res) });
        solved = true;
      });
      if (level > 2) {
        // she walks by herself: the signpost is no scene; its scope is undone when the world is left
        const scope = scrollScope(), at = (id: string) => places.find((p) => p.id === id)!;
        scrollRun.set(g, scope);
        try {
          const goal = textOf(sc, places, level), run = (place: string, from: { x: number; z: number }) =>
            runSignpost(g as unknown as Game, scope, { place: at(place), level, from, goal, ask: 'q_scroll' });
          solved = (await run(sc.place, { x: sc.pos.x, z: sc.pos.z })).solved;
          if (solved && level >= 5 && !gone) solved = (await run(sc.then, at(sc.place))).solved;
        } finally { scope.dispose(); if (scrollRun.get(g) === scope) scrollRun.delete(g); }
      }
      if (!solved || gone) return;
      const state = scrollsOf(g.ws, shownDay);
      if (!state.found.includes(sc.id)) state.found.push(sc.id);
      scrolls = scrolls.filter((x) => x !== sc);
      if (scrollMesh) scrollMesh.count = scrolls.length;
      g.sparks.burst(g.above(sc.pos, 0), '#f6e7b8', 30, 4);
      g.addStars(3, g.above(g.hero.root.position, 1.4));     // SCROLL_REWARD, a literal as src/game/no-penalties.test.ts reads it
      g.persist();
      await g.praise();
    } finally { opening = false; }
  }
  const refreshUnsolved = () => { unsolvedPos.length = 0; for (const s of shown) if (!s.solved) unsolvedPos.push(s.pos); };

  async function open(s: (typeof shown)[number]) {
    if (s.solved || opening) return;
    opening = true;
    try {
      await playScene(stage(), `mystery ${s.id}`, async () => {
        g.cam.focus = g.above(s.pos, -0.4);
        await g.speech.line('mystery_found', 'story');
        // the first golden star of the game: Pip says it is for her, the cat what golden stars are (lines of step 2,
        // season2-lines §3: pip_star, cat_star_gold) - once, before its task
        if (s.kind === 'gold' && tellOnce(g.save, 'pip_cat_star')) {
          g.persist();
          await g.speech.english('pip_star', '🐦');
          await g.speech.line('pip_cat_star', 'story');
        }
        // a golden star plays the weakest of the open English skills (step 3, ./mystery.ts goldStep), chosen as it opens
        const step = s.kind === 'gold' ? goldStep(g.save, s.step, g.rng) : s.step;
        const type0 = typeOf(step, 1), skill = SKILL[type0], level = levelFor(g.save, skill);
        // on the top level of addition and take away, every other time an example in breadth (LEARN-27, ./wide.ts);
        // the type is chosen as the task opens: a task turned away takes no turn
        const res = await g.task(() => { const type = mixWide(g.save, skill, typeOf(step, level), g.rng); return g.plan.runTask(type, level, g.hooksFor('🐱'), g.rng); });
        if (!res.solved) { void g.speech.line('mystery_wait', 'story'); return; }      // closed: it waits, nothing is taken
        recordTask(g.save, skill, res.wrong, res.helped === true, answerOf(res));   // with the hint or a helper: no level up
        const state = mysteryOf(g.ws, shownDay);
        // counted once per star and day: a solved star opened again the same day (the flowers moved when English goes off) adds nothing
        const dust = markSolved(g.save, g.ws, state, s);
        s.solved = true;
        refreshUnsolved();
        g.sparks.burst(g.above(s.pos, 0), MYSTERY_COLOR[s.kind], 36, 4);
        g.addStars(3, g.above(g.hero.root.position, 1.4));     // MYSTERY_REWARD, a literal as src/game/no-penalties.test.ts reads it
        await g.speech.line('mystery_won', 'story');
        if (dust) await g.speech.line('stardust_first', 'story');      // the first star dust of the game (./stardust.ts)
        await g.praise();
        await beginTrail(s);
      });
    } finally { opening = false; }
  }

  /**
   * The short adventure of the day (./star-trail.ts): once Pip is met, the first golden star solved in a world that day -
   * any star with English off - tells the way to his gift at one of two places seen from it: Pip in English, or the cat.
   * Only where the lines of its places are recorded: an unrecorded line would go to the device's synthesizer.
   */
  async function beginTrail(s: (typeof shown)[number]) {
    const english = g.save.english !== false;
    if (!g.save.pip?.met || (english && s.kind !== 'gold') || trailOf(g.ws, shownDay)) return;
    const two = trailPlaces(places, s.pos, g.world.id, shownDay);
    if (!two) return;
    const id = trailLine(g.world.id, two[0].id, english);
    // the cat's line of a place: the clip of the core (the valley) or of the world's voice (worlds 2-5), the world entered
    if (english ? !EN.has(id) : clipFor(id) === null) return;
    startTrail(g.ws, shownDay, s.id, two[0].id, two[1].id);
    g.persist();
    placeGift();
    if (english) await g.speech.english(id, '🐦'); else await g.speech.line(id as SpokenKey, 'story');
  }

  /** The gift of today's adventure at its place, until found (none: no adventure today, or found). */
  function placeGift() {
    const t = trailOf(g.ws, shownDay), at = t && !t.found ? places.find((p) => p.id === t.place) : undefined;
    gift = at ? new THREE.Vector3(at.x, g.groundY(at.x, at.z) + GIFT_FLOAT, at.z) : null;
    if (giftMesh) giftMesh.visible = !!gift;
  }

  /** She has come to the gift: a find of the world, the one she has fewest of, and Pip's word (the cat's praise without English). */
  async function takeGift() {
    const t = trailOf(g.ws, shownDay);
    if (!t || t.found || !gift) return;
    t.found = true;
    const at = gift;
    gift = null;
    if (giftMesh) giftMesh.visible = false;
    const w = g.world, kinds = w?.collect && w.daily?.places.length ? setKindsOf(w.collect) : [];
    const [kind] = leastInStash(g.save, kinds);
    if (kind) addToStash(g.save, kind);
    g.sparks.burst(g.above(at, 0.2), kind ? COLLECT_KINDS[kind].color : '#ffe066', 36, 4);
    g.persist();
    if (g.save.english !== false && EN.has(TRAIL_FOUND)) await g.speech.english(TRAIL_FOUND, '🐦'); else await g.praise();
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
    get scrolls() { return scrolls; },
    get drawn() { return !!mesh && drawn && shown.length > 0; },
    unsolved: () => unsolvedPos,
    update: (time, canMove) => {
      if (gone) return;
      if (hidden()) { if (giftMesh) giftMesh.visible = false; if (shown.length || scrolls.length) { shown = []; scrolls = []; spots.length = 0; refreshUnsolved(); if (mesh) mesh.count = 0; if (scrollMesh) scrollMesh.count = 0; } return; }
      const d = day();
      // a new day, the lever, or the golden stars come or gone (Pip met; the parent turned English on or off)
      if (d !== shownDay || mysteryHold.all !== shownAll || goldStars(g.save) !== shownGold || (!shown.length && def)) place(d);
      if (giftMesh && gift) {
        giftMesh.position.set(gift.x, g.groundY(gift.x, gift.z) + GIFT_FLOAT + 0.08 * Math.sin(time * 2.2), gift.z);
        giftMesh.rotation.y = time * 0.9;
        const h = g.hero.root.position;
        if (canMove && !opening && Math.hypot(h.x - gift.x, h.z - gift.z) < TRAIL_R) { opening = true; void playScene(stage(), 'trail gift', () => takeGift()).finally(() => { opening = false; }); }
      }
      if (scrollMesh) {
        scrolls.forEach((sc, i) => {
          sc.pos.y = g.groundY(sc.pos.x, sc.pos.z) + SCROLL_FLOAT + (0.5 + 0.5 * Math.sin(time * 1.5 + i * 2)) * SCROLL_BOB;
          scrollMesh!.setMatrixAt(i, m4.compose(sc.pos, q.setFromAxisAngle(up, 0.6 + 0.25 * Math.sin(time * 0.7 + i)), sv.setScalar(1)));
        });
        scrollMesh.instanceMatrix.needsUpdate = true;
      }
      if (!mesh) return;
      drawn = showR === undefined || near();
      mesh.visible = drawn;
      shown.forEach((s, i) => {
        if (s.solved) { mesh!.setMatrixAt(i, m4.compose(s.pos, q.identity(), sv.setScalar(0))); return; }
        s.pos.y = g.groundY(s.pos.x, s.pos.z) + FLOAT + (0.5 + 0.5 * Math.sin(time * 1.8 + i)) * BOB;
        mesh!.setMatrixAt(i, m4.compose(s.pos, q.setFromAxisAngle(up, time * 1.2 + i), sv.setScalar(SCALE * (1 + 0.08 * Math.sin(time * 4 + i)))));
      });
      mesh.instanceMatrix.needsUpdate = true;
      // the line of the day: once a day per world, the first time she is free to move while some star waits - and the
      // cat can say it. The line is a hint: the planner turns away one that comes while another line sounds or a task
      // is open, and a day marked as told then would never hear of its stars (seen in the whole session of the
      // walkthrough, 2026-12-02). So the day is told only when the line starts; until then it waits for a quiet moment.
      const state = mysteryOf(g.ws, shownDay);
      if (canMove && !state.told && unsolvedPos.length && quiet()) { state.told = true; g.persist(); void g.speech.line('mystery_day', 'hint', 4000); }
    },
    dispose: () => {
      gone = true;
      if (mesh) { g.scene.remove(mesh); (mesh.material as THREE.Material).dispose(); mesh.dispose(); mesh = null; }
      if (giftMesh) { g.scene.remove(giftMesh); (giftMesh.material as THREE.Material).dispose(); giftMesh.geometry.dispose(); giftMesh = null; }
      if (trailHint.again === hintAgain) trailHint.again = null;
      if (scrollMesh) { g.scene.remove(scrollMesh); (scrollMesh.material as THREE.Material).dispose(); scrollMesh.geometry.dispose(); scrollMesh.dispose(); scrollMesh = null; }
      scrollRun.get(g)?.dispose();
      spots.length = 0; unsolvedPos.length = 0;
    },
  };
}
