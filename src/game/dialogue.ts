import { sfx } from '../core/audio';
import { speaking, willSay } from '../core/voice';
/**
 * How many times the game has decided, after a shard's thanks, whether to say "go on" (go_next): the walkthrough
 * (`__game.shardsSettled`) waits for this instead of a while of game time, which a starved runner may never reach.
 */
export const shardsSettled = { n: 0 };
import { fanfare } from '../ui/ui';
import { bindAchievements } from '../ui/achieve';
import { grantNow, stopPoint } from './stops';
import { tf } from '../ui/strings';
import type { Game } from './context';
import { TOP_20, levelFor, recordDare, recordTask, type SkillId } from './skills';
import { giftsOf } from './gift-card';
import { bump, heardHalf, nextFirst, tellFind, type Streak } from './next-lead';
import { guideState } from './guide-rule';
import { paySeasonGifts } from './gifts';
import { dareLevel, mayDare } from './dare';
import { askHarder, askMore, askOneMore } from '../ui/dare';
import { TALE_SKILL, TALE_STEP, ownTale, taleLevel, stepPays, taleQuestions, talePaidFlag } from './own-tale';
import { capsOf } from './tasks/number-cap';
import { recentTales } from './tasks/riddle';
import { partOwed } from './chains';
import { playScene, type Stage } from './stage';
import { replayStep } from './planner';
import { SUBJECT_OF, newSubjectKinds, storyKinds } from '../s2/subjects';
import type { Subject } from '../s2/types';
import { mixWide } from './wide';
import { SKILL, answerOf } from './taskviews/panel';
import type { TaskType } from './tasks/types';
import { isSkillStep, typeOf, type SkillStep } from './tasks/index';
import type { TaskResult } from './taskviews/panel';
import type { CharacterDef, Npc, WorldLines, WorldTask } from './world';
import { canTrade, todayOffer, trade, tradeHold, tradeHooks, type Offer, type Trades } from './trade';
import { dailyDay } from './daily-find';
import { chooseTalk, openPotionAsk, openTrade, openWingsAsk } from '../ui/trade';
import { errandBy } from './errand-play';
import { offers } from './offers';
import { setMark } from './marks';
import { parting } from './parting';
import { offerNow, takeWings, wingsGiven, wingsNow, type WingsOffer } from './world-wings';
import { wishWings } from './potion-wish';
import { stock } from './shop';
import { sowFirst } from './garden';
import { COLLECT_KINDS, setKindsOf, tierOf } from './collections';
import { addToStash, inStash, leastInStash } from './stash';
import { askBy, askStage, givePotion, markHint, type PotionAsk } from './potion-ask';
import type { SpokenKey } from '../ui/strings';
import type { SeasonsKey } from '../seasons/strings-seasons';
import { invited } from './invited';

export interface Dialogue {
  /** A conversation with a character: the next steps of its chain, or one of its games again once it is finished. */
  talk(n: Npc): Promise<void>;
  /**
   * Step `k` of `n`'s chain done by a task in the background (its `done`, or the world itself after a reload, when the
   * task started in an earlier session): the chain moves on and gives its stars; the last step gives the part at once.
   * `played`: the task ended in a task played in the world (swim to the gate, then the lock there): its result goes to
   * the step's skill as a task in the foreground's would; without it the step records nothing (the nuts, the maze).
   */
  stepDone(n: Npc, k: number, played?: TaskResult): void;
}

/** What the conversation needs of a world: its characters, the lines of its own, and its tasks by the id of their step. */
export interface DialogueWorld {
  readonly characters: readonly CharacterDef[];
  readonly lines: WorldLines;
  readonly tasks: Readonly<Record<string, WorldTask>>;
  /** The asks of its characters for a trade (PLAY-28, src/game/trade.ts), by their ids; none - no trades in this world. */
  readonly trades?: Trades;
  /** Its resident who gives the world's wings for its potion and stars (./world-wings.ts); none - no wings of its own. */
  readonly wings?: WingsOffer;
  /** The requests of the seasons of its residents (WORLD-31, ./season.ts), by their ids; none - no request of a season. */
  readonly season?: Readonly<Record<string, SeasonAsk>>;
}

/**
 * A request of a season (WORLD-31, docs/worlds/seasons.md «Просьбы сезона»): once its resident's chain is finished, in
 * its season and until it is done, the resident asks it in place of its words of a meeting again; done, it gives the
 * stars of a step and the sticker of the map of the year (`save.year.stickers[key]`); closed, nothing - asked again.
 */
export interface SeasonAsk {
  /** The sticker's key: `<world>:<season>`. */
  readonly key: string;
  /** The season of the world is the request's. */
  on(): boolean;
  /** The task played in the world (`run`); its skill's level, no higher than `top`. */
  readonly task: WorldTask & { run(n: Npc, level: number): Promise<TaskResult> };
  readonly top: number;
  /**
   * The resident's words asking it and thanking for it (lines of the pack of the seasons, src/seasons/strings-seasons.ts);
   * no `ask` - the task's own question asks it (a line said once, not twice); a request in steps asks each in its
   * words (a function: read at each talk).
   */
  readonly ask?: SeasonsKey | (() => SeasonsKey); readonly thanks: SeasonsKey;
}

/**
 * The conversations of any world (ARCH-06): each is a scene on `stage`. A step of a chain is a panel task, or the id of
 * one of the world's tasks: a foreground one (`run`) the conversation waits for, a background one (`start`) moves the
 * chain on by itself when it calls `done`. Finishing a chain gives its character's part; all the parts, the world's
 * last words. What the cat says after a scene is said once it is over, never inside it.
 */
export function createDialogue(g: Game, stage: Stage, world: DialogueWorld): Dialogue {
  const { save, ws, hero, cat, cam, sparks, persist, refreshHud, addStars, above, fault, praise, task, hooksFor } = g;
  const { line } = g.speech;
  const { characters, lines, tasks, trades, wings } = world;
  /** The cat tells what a trade is the first time a character offers one in a session. */
  let tradeTold = false;
  tradeHooks.offer = trades ? (who, day) => (trades[who] ? todayOffer(save, ws, who, trades[who], day) : null) : null;
  wingsNow.offer = wings ?? null;
  const background = Object.values(tasks).filter((t) => t.start);
  g.deed = { world: g.worldId, on: () => background.some((t) => t.active?.() || t.begun?.()) };
  // Every panel task of the conversations is planned (src/game/planner.ts, one planner for the session, `g.plan`): the
  // examples with mistakes come back, the same task never twice in a row.
  const { plan } = g;
  // The stop points of this game (src/game/stops.ts): the achievements' scene comes in at them.
  bindAchievements(g);

  const finished = (c: CharacterDef) => (ws.quests[c.id] ?? 0) >= c.steps.length;
  /**
   * A character's own request after its thanks (CharacterDef.after: Tyanuchka's "find my little one") that would start
   * while a task is open is not turned away and lost - a child who closed the card and ran on to the next character
   * would never hear the way to the pet. It is owed, by the character: said at the end of the next conversation or scene
   * once nothing sounds and no task is open, or by the character itself when it is met again.
   */
  const owed = new Map<string, () => Promise<void>>();
  /**
   * Free for a request: nothing sounds (it would cut another's words off), no task is open (it would be turned away)
   * and no scene holds the heroine (another character's conversation).
   */
  const free = () => !speaking() && willSay('story') && !g.busy;
  const offer = (id: string, ask: () => Promise<void>) => { if (free()) void ask(); else { owed.set(id, ask); sayOwed(); } };
  // A request owed waits, frame by frame, for the first free moment of this entry into the world; a world left forgets it.
  const visit = g.visit;
  let waiting = false;
  function sayOwed() {
    if (waiting || !owed.size) return;
    waiting = true;
    const look = () => {
      if (g.visit !== visit) { owed.clear(); waiting = false; return; }
      const [id, ask] = owed.entries().next().value ?? [];
      if (!id || !ask) { waiting = false; return; }
      if (!free()) { requestAnimationFrame(look); return; }
      owed.delete(id); waiting = false;
      void ask().then(sayOwed);
    };
    look();
  }
  // A panel step names a task type, or a skill whose type follows the level (R34: "compose", the composition of a number).
  type PanelStep = TaskType | SkillStep;
  const isPanel = (s: string): s is PanelStep => s in SKILL || isSkillStep(s);
  const skillOf = (s: PanelStep): SkillId => (isSkillStep(s) ? s : SKILL[s]);
  /** The subject of a panel step (Season 2, part I): that of the type it plays - one subject on every level. */
  const subjectOf = (s: PanelStep): Subject => SUBJECT_OF[typeOf(s, 1)];
  /**
   * The panel task of a step: of the type the step plays on `level`, or - on the top level of addition and take away,
   * every other time - an example in breadth in its place (LEARN-27, src/game/wide.ts). The type is chosen as the task
   * opens: a task turned away (the world left meanwhile) takes no turn.
   */
  const panelTask = (step: PanelStep, skill: SkillId, level: number, emoji: string) => {
    const type = mixWide(save, skill, typeOf(step, level), g.rng);
    return plan.runTask(type, level, hooksFor(emoji), g.rng);
  };

  /**
   * «А складніше зможеш?» (LEARN-28, src/game/dare.ts): the character asks, the card has «Так!» and «Іншим разом».
   * Taken - a task of the same step a level higher, through the same planner as a task she asked for: a new example of
   * that level, and a mistake in it is not kept to come back. Its result is recorded by the rule of such a task
   * (`recordDare`). Tells whether it was solved: the stars and the praise are the caller's, the same as for the task of
   * that place.
   */
  async function dare(n: Npc, step: PanelStep, skill: SkillId, given: number): Promise<boolean> {
    const q = n.def, level = dareLevel(given);
    void line('npc_harder', 'story', 0, q.emoji); invited.said = true;
    if (!await askHarder(q.emoji)) return false;
    const res = await task(() => plan.runTask(typeOf(step, level), level, hooksFor(q.emoji), g.rng, true));
    cam.focus = above(n.pos, 1.1);
    if (!res.solved) return false;                  // closed by the child: nothing is recorded, as for any task
    recordDare(save, skill, level, res.wrong, res.helped === true, answerOf(res));
    giftsOf(g)?.owe();                              // a harder task solved earns a card of a gift (PLAY-65, ./gift-card.ts)
    return true;
  }

  /**
   * A resident's find for a game again (PLAY-40, the customer's word of 2026-11-30: «жителі платять знахідками»): one of
   * its world's kinds, the one she has fewest of, into the stash - for the game, and one more for a harder example
   * solved: a rare one of its world (`rare`, PLAY-41, the customer's word of 2026-12-01), the one she has fewest of; the
   * same with or without mistakes. Never a special find. Only in a world that lays finds out by the day (not the hub).
   * The cat says so once a conversation (`told`). False - none given.
   */
  async function residentFind(told: boolean, rare = false): Promise<boolean> {
    const w = g.world, all = w?.collect && w.daily?.places.length ? setKindsOf(w.collect) : [];
    const rares = all.filter((k) => tierOf(k) === 'rare'), kinds = rare && rares.length ? rares : all;
    const [kind] = leastInStash(save, kinds);
    if (!kind) return false;
    const had = inStash(save, kind) > 0;
    addToStash(save, kind);
    sfx('chime');
    sparks.burst(above(hero.root.position, 1.6), COLLECT_KINDS[kind].color, 30, 3);
    persist();
    if (rare && tierOf(kind) === 'rare') await line('npc_rare', 'story');   // a rare one is told every time (PLAY-41)
    else if (!told && tellFind(findsToldDay, dailyDay(), had)) { findsToldDay = dailyDay(); await line('npc_finds', 'story'); }   // once a day (a launch) and for a new kind (./next-lead.ts)
    return true;
  }

  // ----- conversations -----
  /** A game again of resident `n` after its chain (LEARN-16): its weakest game, for a star, a find and a harder example. */
  async function replay(n: Npc) {
    const q = n.def;
    // Which game: the subject first, then the weakest skill within it (Season 2, part I; layout §4) - of its own
    // games and, once Pip is met, of the new subjects as well: a replay may be English or reading (R33). A character
    // of mathematics may give a funny word problem too (LEARN-41, src/s2/subjects.ts `storyKinds`).
    const own: PanelStep[] = (q.plays ?? q.steps).filter(isPanel);
    // and not its own last replay, nor the skill of the task just before (LEARN-16, `weakest`)
    const also = [...newSubjectKinds(save), ...storyKinds(own.map(subjectOf))];
    const step = replayStep([...own, ...also], { skill: skillOf, subject: subjectOf }, save, g.rng, `${g.worldId}:${q.id}`);
    const skill = skillOf(step), level = levelFor(save, skill);
    // a game of the world played in the world on her level (PLAY-01: the first world's sorting, order, comparing -
    // no longer steps of its chains, item 1 of 2026-12-11), else on the panel
    const wt = tasks[step], top = Math.min(level, TOP_20);
    const inWorld = !!wt?.run && level <= TOP_20 && (wt.inWorld?.(top) ?? true);
    const res = await task(() => inWorld ? wt!.run!(n, top) : panelTask(step, skill, level, q.emoji));
    if (inWorld) cam.focus = above(n.pos, 1.1);
    if (res.solved) {
      recordTask(save, skill, res.wrong, res.helped === true, answerOf(res)); addStars(1, above(hero.root.position, 1.4)); await praise();
      const told = await residentFind(false);        // and a find of its world (PLAY-40)
      // and, once a day a world, a card of its world's pieces (PLAY-65: the residents give them for their games); a funny
      // word problem owes its own card, as any (./gift-card.ts)
      if (step !== 'riddle') giftsOf(g)?.oweWorld();
      // a harder example, if she wishes (LEARN-28): a star and the praise for it as for the game itself. Only after
      // a game of the character's own: a level up of English words or of reading is not a harder example of the same
      if (own.includes(step) && mayDare(save, skill, level, res) && await dare(n, step, skill, level)) { addStars(1, above(hero.root.position, 1.4)); await praise(); await residentFind(told, true); }
      await stopPoint('task');
    }
  }

  /**
   * What the resident says after a solved step of its chain that goes on: its own word of that step, else the shared «ось іще
   * одне завдання» - not said when the next step has a word of its own (2026-12-16: not two invitations in a row).
   */
  async function between(q: CharacterDef, k: number) {
    const own = q.solved?.[k];
    if (!own && q.asks?.[k + 1]) return;
    await line(own ?? 'npc_next', 'story', 0, q.emoji);
    invited.said = true;
  }

  /** The cat's «go on» line after the last shard's thanks (owed to the close of the next conversation when a quick «Привіт!» cut it off, ./next-lead.ts). */
  let goNextOwed = false, goNextAt = 0;
  /** The day the cat last said «а ще знахідка» in this launch (not saved: a launch is a day's visit at most). */
  let findsToldDay: string | undefined;
  /** The games she played in a row with one resident after its chain: «Далі» goes first at the third. */
  let streak: Streak = { id: null, n: 0 };
  /** How many times each character was met after its chain: its `again` lines in turn. */
  const metAgain = new Map<string, number>();
  /** A request of a season closed by the child: passed over the next time its resident is met, once (its wings offered then). */
  const passedOver = new Set<string>();
  async function talk(n: Npc) {
    const q = n.def;
    // a quick «Привіт!» after a shard cuts the cat's «go on» off: heard to more than half it is done, else it is owed to the close
    if (goNextOwed && heardHalf(goNextAt, performance.now())) goNextOwed = false;
    const carried = goNextOwed ? goNextAt : -1;
    let onward = () => {};      // what the cat says once the scene is over, see givePart
    let farewell = false;       // she said goodbye: she steps away once the scene is over (./parting.ts)
    parting.drop();
    invited.said = false;
    await playScene(stage, `talk ${q.id}`, async () => {
      cam.focus = above(n.pos, 1.1);
      hero.play('Talk');
      // a character with a clip of its talk says its first words with it (the forest's, 2026-11-21), then stands again
      if (n.actor.has('Talk')) n.actor.once('Talk', 'Idle');
      fault();
      const done = ws.quests[q.id] ?? 0;
      // The character's own task of the world is on: it asks its question again, under that task's bubble.
      const own = background.find((t) => t.active?.() && t.owner?.() === q.id);
      if (own) { await own.reask?.(n); return; }
      if (done >= q.steps.length) {           // the chain is finished: replay its game of the weakest skill for stars (LEARN-16)
        // a chain the move of item 1 finished (./chains.ts): its part, owed, with its thanks and its card - never silently
        if (ws.flags[partOwed(q.id)] === true) { delete ws.flags[partOwed(q.id)]; onward = await givePart(n); return; }
        // its own request owed (turned away by a task open when it was due): said now, in place of its words of a meeting again
        const mine = owed.get(q.id);
        if (mine) { owed.delete(q.id); await mine(); return; }
        // on the road to what has just opened its requests wait: the way first (./offers.ts `road`)
        const asks = offers.may('ask');
        // the request of its season (WORLD-31), until it is done
        const sa = asks ? world.season?.[q.id] : undefined;
        const passed = passedOver.delete(q.id);
        if (sa && !passed && sa.on() && save.year?.stickers?.[sa.key] !== true) {
          if (sa.ask) { await line((typeof sa.ask === 'function' ? sa.ask() : sa.ask) as SpokenKey, 'story', 0, q.emoji); invited.said = true; }
          const skill = sa.task.skill, level = Math.min(levelFor(save, skill), sa.top);
          const res = await task(() => sa.task.run(n, level));
          cam.focus = above(n.pos, 1.1);
          if (!res.solved) {                        // closed by the child: asked again, the time after the next
            // its wings are not put off by a request she did not finish (the sea's, the lead's condition of 2026-12-12)
            if (wings?.who === q.id && !wingsGiven(save, wings)) passedOver.add(q.id);
            return;
          }
          recordTask(save, skill, res.wrong, res.helped === true, { type: sa.key, ...answerOf(res) });
          const year = save.year ??= {};
          year.stickers = { ...year.stickers, [sa.key]: true };
          const gift = paySeasonGifts(save);            // the cell's gift of the building (./build/season-gifts.ts), its card after
          if (gift.length) giftsOf(g)?.season(gift);
          addStars(3, above(hero.root.position, 1.4));
          if (n.actor.has('Yes')) n.actor.once('Yes', 'Idle');
          persist();
          await praise();
          await line(sa.thanks as SpokenKey, 'story', 0, q.emoji);
          await stopPoint('task');
          return;
        }
        // a resident's ask of a potion (src/game/potion-ask.ts): while its world is not open, the hint once (a promise in
        // the book); once it can be brewed, the ask - in the choice, before a trade of today
        const pa = !tradeHold.held ? askBy(q.id) : undefined, stage = pa && pa.world === g.world.id ? askStage(save, pa) : 'off';
        if (pa && asks && stage === 'hint' && pa.hint !== false && ws.flags[`potion_hint_${q.id}`] !== true) { markHint(ws, pa); persist(); await line(`${q.id}_potion_hint` as SpokenKey, 'story', 0, q.emoji); }
        // a trade asked today (PLAY-28): the choice first - play, trade or goodbye; without an ask, as it always was
        const offer = trades?.[q.id] && !tradeHold.held ? todayOffer(save, ws, q.id, trades[q.id], dailyDay()) : null;
        // its world's wings (./world-wings.ts): offered in the choice until they are hers, its words of offering once a game
        const wo = wings?.who === q.id && !tradeHold.held && !wingsGiven(save, wings) ? wings : undefined;
        // the errand of the day after the world's finale (./errand-play.ts): asked in place of a trade of today and of the
        // words of a meeting again - after the wings and the potion's ask, which wait for her until she takes them
        const errand = asks && !wo && stage !== 'ask' ? errandBy(q.id) : null;
        if (errand) { await errand(); invited.said = true; return; }
        // the choice of «Грати / Обмін / Бувай» is the question of a game again already; without it the card «А ще одну?» asks it
        let chosen = false;
        const nf = nextFirst(streak, q.id, characters.some((c) => !finished(c)));   // twice with it in a row: «Далі» first (./next-lead.ts)
        if (wo && stage !== 'ask') {
          if (offerNow(ws, wo)) { persist(); await line(`${q.id}_wings_offer` as SpokenKey, 'story', 0, q.emoji); }
          const pick = await chooseTalk(q.emoji, nf);
          if (pick === 'next') { guideState.ask(); farewell = true; return; }
          if (pick === 'bye') { farewell = true; return; }
          if (pick === 'trade') { farewell = !await wingsWith(n, wo); return; }
          chosen = true;
        } else if (offer || stage === 'ask') {
          if (stage === 'ask') {
            // its ask said once (the sparkles after the cat's reminder lead here until then, src/game/explore-lead.ts)
            if (ws.flags[`potion_asked_${q.id}`] !== true) { ws.flags[`potion_asked_${q.id}`] = true; persist(); await line(`${q.id}_potion_ask` as SpokenKey, 'story', 0, q.emoji); }
          } else if (!tradeTold && offer && canTrade(save, ws, q.id, offer, dailyDay())) { tradeTold = true; await line('trade_hi', 'story'); }   // «can be traded» only when something can
          const pick = await chooseTalk(q.emoji, nf);
          if (pick === 'next') { guideState.ask(); farewell = true; return; }
          if (pick === 'bye') { farewell = true; return; }
          if (pick === 'trade') { farewell = !(stage === 'ask' ? await potionWith(n, pa!) : await tradeWith(n, offer!)); return; }
          chosen = true;
        }
        // its own words of a meeting again, in turn (CharacterDef.again), or the shared one
        const again = q.again?.length ? q.again[(metAgain.get(q.id) ?? 0) % q.again.length] : 'npc_again';
        metAgain.set(q.id, (metAgain.get(q.id) ?? 0) + 1);
        await line(again, 'story', 0, q.emoji); invited.said = true;
        // «А ще одну?» (item 1 of 2026-12-11): a game again only on «Так!»; «Іншим разом» - nothing is lost
        if (!chosen) {
          const more = nf ? await askMore(q.emoji) : await askOneMore(q.emoji) ? 'yes' : 'no';
          if (more === 'next') guideState.ask();
          if (more !== 'yes') { farewell = true; return; }
        }
        streak = bump(streak, q.id);
        await replay(n);
        return;
      }
      if (done === 0 && q.hi) { await line(q.hi, 'story', 0, q.emoji); invited.said = true; }
      let dared = false;      // «А складніше зможеш?» is asked once in a conversation
      for (let k = done; k < q.steps.length; k++) {
        const step = q.steps[k];
        const wt: WorldTask | undefined = tasks[step];
        // what the step is about, in the character's words (CharacterDef.asks), before its task
        // a story's own invitation is not said (2026-12-16): the greeting has invited, the condition is on the panel
        const ask = step === TALE_STEP ? null : q.asks?.[k];
        if (ask) { await line(ask, 'story', 0, q.emoji); invited.said = true; }
        if (step === TALE_STEP) {
          // its own story (./own-tale.ts): on her level of «Задачі», one above while her last answers are clean (then a
          // harder example by its rule, `recordDare`); the stars of the questions it took the place of
          const { level, up } = taleLevel(save), skill: SkillId = TALE_SKILL;
          const res = await task(() => plan.runSpec(ownTale(q.id, level, g.rng, capsOf(save), recentTales(save.riddleLog)), hooksFor(q.emoji), up));
          cam.focus = above(n.pos, 1.1);
          if (!res.solved) return;
          ws.quests[q.id] = k + 1;
          if (up) recordDare(save, skill, level, res.wrong, res.helped === true, answerOf(res));
          else recordTask(save, skill, res.wrong, res.helped === true, { type: 'riddle', ...answerOf(res) });
          for (let i = 0; i < taleQuestions(q); i++) addStars(3, above(hero.root.position, 1.4));
          if (n.actor.has('Yes')) n.actor.once('Yes', 'Idle');
          await praise();
          if (k < q.steps.length - 1) { await stopPoint('task'); await between(q, k); }
          else { const own = q.solved?.[k]; if (own) await line(own, 'story', 0, q.emoji); }
          continue;
        }
        if (wt?.start) {
          // A task in the background: the chain moves on when it is done, the conversation ends here.
          wt.start(n, (played) => stepDone(n, k, played));
          return;
        }
        const skill = wt ? wt.skill : skillOf(step as PanelStep), level = levelFor(save, skill);
        // a task in the world plays some levels only (PLAY-01), and none above the ladder to 20 (LEARN-44): a step that
        // is a task of the panel too plays its numbers to 100 there; one of the world alone plays them as its TOP_20
        const top = Math.min(level, TOP_20);
        const inWorld = !!wt?.run && (level <= TOP_20 || !isPanel(step)) && (wt.inWorld?.(top) ?? true);
        const res = await task(() => inWorld ? wt!.run!(n, top) : panelTask(step as PanelStep, skill, level, q.emoji));
        cam.focus = above(n.pos, 1.1);
        if (!res.solved) return;                    // closed by the child: come back any time
        recordTask(save, skill, res.wrong, res.helped === true, { type: String(step), ...answerOf(res) });   // with a helper: no level up (src/game/helpers.ts)
        grantNow(g);                                // the task is earned before the chain: «first task» is its own moment, not the shard's
        ws.quests[q.id] = k + 1;
        for (let i = 0; i < stepPays(q, k, ws.flags[talePaidFlag(q.id)] === true); i++) addStars(3, above(hero.root.position, 1.4));     // the same reward with or without mistakes: trying is what counts; the deed that stood after the story pays its stars too
        if (n.actor.has('Yes')) n.actor.once('Yes', 'Idle');
        await praise();
        // A harder example, if she wishes (LEARN-28): after a panel task that is not the last of the chain - its part
        // comes next there - and once in a conversation; solved, it gives the stars of a step and the praise.
        if (!inWorld && !dared && k < q.steps.length - 1 && isPanel(step) && mayDare(save, skill, level, res)) {
          dared = true;
          if (await dare(n, step, skill, level)) { addStars(3, above(hero.root.position, 1.4)); await praise(); }
        }
        // A stop point after the praise; after the last step the card of the part comes first (CharacterDef.solved: own word)
        if (k < q.steps.length - 1) { await stopPoint('task'); await between(q, k); }
        else {
          // the last step: its stop point too, the first task's scene (if it is due) comes before the card of the part
          await stopPoint('task');
          const own = q.solved?.[k]; if (own) await line(own, 'story', 0, q.emoji);
        }
      }
      onward = await givePart(n);
      // no «А ще одну?» here (A3c, the customer's word of 2026-12-15: fewer tasks): the chain ends with its part; the game again
      // is offered when she meets the resident again (below)
    });
    invited.said = false;
    onward();
    sayOwed();
    // the «go on» a quick «Привіт!» cut off is owed: said at the first calm moment after this conversation, unless this one
    // gave a part of its own (its own «go on» is said then)
    if (carried >= 0 && goNextOwed && goNextAt === carried && !background.some((t) => t.active?.())) {
      goNextOwed = false;
      g.speech.later('go_next', 3000, { life: 20 });
      guideState.ask();
    }
    if (farewell) parting.part(n.pos);
  }

  /**
   * A trade with `n` (PLAY-28): it says its ask in its own voice, the card shows what goes and what comes; on
   * «Обміняти» the finds go, the gift comes (5 stars for its own finds, 15 for far ones), it thanks, the cat says the trade is done.
   */
  async function tradeWith(n: Npc, offer: Offer) {
    const q = n.def;
    // a favourite fruit (part C3): the shared words only - no line of its own
    const own = !offer.fruit;
    if (own) void line(`${q.id}_trade_${offer.far ? 'far' : 'ask'}` as SpokenKey, 'story', 0, q.emoji);
    if (!await openTrade(save, q.emoji, offer)) return false;
    const gift = trade(save, ws, q.id, offer, dailyDay());
    if (!gift) return true;
    sowFirst(save, g.world.id, dailyDay());      // a resident's gift: the first seed of its world's bed by the Tree (./garden.ts)
    if (gift === 'stars') addStars(offer.far ? 15 : 5, above(hero.root.position, 1.4));
    else { sfx('chime'); sparks.burst(above(hero.root.position, 1.6), '#ffd36b', 40, 4); refreshHud(); persist(); }
    hero.play('Dance');
    if (n.actor.has('Yes')) n.actor.once('Yes', 'Idle');
    if (own) await line(`${q.id}_trade_thanks` as SpokenKey, 'story', 0, q.emoji);
    await line('trade_done', 'story');
    hero.play('Idle');
    return true;
  }

  /**
   * A resident's ask of a potion (src/game/potion-ask.ts): the card shows the potion that goes and the stars that come;
   * on «Віддати» the potion leaves her stock, 15 stars, its thanks, the cat says it is done.
   */
  async function potionWith(n: Npc, a: PotionAsk) {
    const q = n.def;
    if (!await openPotionAsk(save, q.emoji, a.potion)) return false;
    if (!givePotion(save, ws, a)) return true;
    sowFirst(save, g.world.id, dailyDay());
    addStars(15, above(hero.root.position, 1.4));      // POTION_ASK_STARS, a literal as src/game/no-penalties.test.ts reads it
    persist();
    hero.play('Dance');
    if (n.actor.has('Yes')) n.actor.once('Yes', 'Idle');
    await line(`${q.id}_potion_thanks` as SpokenKey, 'story', 0, q.emoji);
    await line('trade_done', 'story');
    hero.play('Idle');
    return true;
  }

  /**
   * A resident's wings of its world (./world-wings.ts): the card shows the potion and the stars that go and the wings that
   * come; on «Обміняти» they go, the wings are hers, its words of giving, the cat says it is done.
   */
  async function wingsWith(n: Npc, o: WingsOffer) {
    const q = n.def;
    // its potion short (the customer's «ок, делаем» of 2026-12-14): the wings wish it (./potion-wish.ts - the cauldron calls
    // to it, the sparkles lead to the way to the Tree and there to the cauldron, the book opens on its recipe) and the cat
    // says once, over the card, where such a potion is made
    if (stock(save, o.potion) === 0) {
      wishWings(ws);
      const tell = ws.flags.wings_where !== true;
      if (tell) ws.flags.wings_where = true;
      persist();
      if (tell) void line('wings_where', 'story');
    }
    if (!await openWingsAsk(save, q.emoji, o)) return false;
    if (!takeWings(save, o)) return true;
    wishWings(ws, false);
    setMark(ws, 'wings', 'given', dailyDay());      // what she has from this world since today: a tile of the book (./changes.ts)
    sfx('chime'); sparks.burst(above(hero.root.position, 1.6), '#ffd36b', 40, 4);
    refreshHud(); persist();
    hero.play('Dance');
    if (n.actor.has('Yes')) n.actor.once('Yes', 'Idle');
    await line(`${q.id}_wings_give` as SpokenKey, 'story', 0, q.emoji);
    await line('trade_done', 'story');
    hero.play('Idle');
    return true;
  }

  /**
   * Returns what is left for after the scene: its end clears the bubble, so the cat's "go on" comes after it, and after
   * the character's thanks - a hint does not cut the story off. While a task of the world runs in the background its
   * bubble leads the way: nothing is said.
   */
  async function givePart(n: Npc): Promise<() => void> {
    const count = characters.filter(finished).length;
    sfx('fanfare');
    hero.play('Dance'); cat.play('Dance');
    sparks.burst(above(n.pos, 2), n.def.shard, 60, 6); sparks.burst(above(n.pos, 2), '#fff2a8', 40, 5);
    refreshHud(); persist();
    const thanks = line(n.def.thanks ?? lines.partGiven, 'story', 0, n.def.emoji);
    // its own word after the thanks (CharacterDef.after: a request that opens what comes next), in place of "go on"
    const after = n.def.after, ask = after ? () => line(after, 'story', 0, n.def.emoji) as Promise<void> : null;
    await fanfare(lines.partTitle, tf(lines.partText, { n: count }), n.def.shard);
    cat.play('Idle');
    // The last part: "every shard is back" belongs to its moment, before an achievement's scene (the stop point after it).
    if (count === characters.length) { await line(lines.allParts, 'story'); await stopPoint('part'); return () => { if (ask) offer(n.def.id, ask); shardsSettled.n++; }; }
    await stopPoint('part');
    return () => {
      void thanks.then(() => {
        if (ask) offer(n.def.id, ask);
        else if (!background.some((t) => t.active?.())) {
          // the next conversation waits for this line to end (./next-lead.ts), and the sparkles show the way at once
          goNextOwed = true; goNextAt = performance.now();
          void line('go_next', 'hint', 5000).then(() => { if (heardHalf(goNextAt, performance.now())) goNextOwed = false; }, () => {});
          guideState.ask();
        }
        shardsSettled.n++;
      });
    };
  }

  function stepDone(n: Npc, k: number, played?: TaskResult) {
    const q = n.def;
    if ((ws.quests[q.id] ?? 0) > k) return;      // done already
    const skill = tasks[q.steps[k]]?.skill, res = played;
    if (res?.solved && skill) recordTask(save, skill, res.wrong, res.helped === true, { type: String(q.steps[k]), ...answerOf(res) });
    // the task is earned before the chain is done: when the step is the whole chain (a chain of one step played in the world, A3c),
    // «first task» and «first shard» are two moments, the scene of the first before the card of the part
    grantNow(g);
    ws.quests[q.id] = k + 1;
    for (let i = 0; i < stepPays(q, k, ws.flags[talePaidFlag(q.id)] === true); i++) addStars(3, above(hero.root.position, 1.2));
    // the last step of the chain done in the background (a part hidden in the world, WORLD-08): its part now, in a
    // scene of its own, and the cat's "go on" after it - as at the end of a conversation
    if (finished(q)) {
      let onward = () => {};
      // a step played in the world that is the whole chain (a chain of one step played in the world, A3c): its stop point comes
      // as after the praise of a task - the first task's achievement before the card of the part, not in one breath with it
      void playScene(stage, `part ${q.id}`, async () => { if (res?.solved && skill) await stopPoint('task'); onward = await givePart(n); }).then(() => { onward(); sayOwed(); });
    }
  }

  return { talk, stepDone };
}
