/**
 * Tyanuchka's free scales (PLAY-47; the episodes of the worlds, the customer's word of 2026-12-03 «по рекомендации»):
 * once his chain is done (the chain itself is not touched, the customer's B7) the scales at the market stay for a game
 * of their own. A button by them («Терези») opens them in the frame of a task in the world: the day's bag on the left
 * pan, four packets in the row (src/game/worldtasks/scales.ts `freeSetOf`); a tap on a packet puts it on the right pan,
 * a tap on one on the pan takes it back, and the beam always shows the heavier side. Each set balances in two ways at
 * least (6 = 4 + 2 = 3 + 3): the first way found this visit Tyanuchka answers asking for another one
 * (`tyanuchka_scales_more`), another way - with his word of a balance (`tyanuchka_scales_finish`). ✕ closes them.
 *
 * A free play: no skill, no stars, nothing wrong. The way balanced last is the world's mark `scales` (src/game/marks.ts,
 * «6:4+2»): the scales stand so, level, until she plays them again - on a later visit too, and after Tyanuchka's task
 * of the scales is played again (WORLD-22 puts its own candies and weights on them, then they stand as she left them).
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import type { TaskResult } from '../../game/taskviews/panel';
import type { WorldTaskShow } from '../../game/worldtasks/core';
import type { WorldTaskPlayer } from '../../game/worldtasks/play';
import { freeAngle, freeMark, freeOfMark, freeSetOf, freeWay, freeWays, type FreeSet } from '../../game/worldtasks/scales';
import type { SpokenKey } from '../../ui/strings';
import { SCALES_AT } from './layout';
import type { ScalesStep } from './scales';

/** The world's mark of the free scales (src/game/marks.ts). */
export const SCALES_MARK = 'scales';
/**
 * The button «Терези»: before the scales on the child's side, beyond them from Tyanuchka - out of the reach of his talk
 * (3 m round him), whose button would else be the one shown.
 */
export const FREE_AT = { x: SCALES_AT.x + 1.8, z: SCALES_AT.z + 0.3, r: 1.2 };

/** Whether the free scales are on: Tyanuchka's chain done (`steps` - its length). */
export const freeDue = (ws: Pick<WorldState, 'quests'>, steps: number): boolean => (ws.quests.tyanuchka ?? 0) >= steps;

export interface FreeScalesHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** The number of steps of Tyanuchka's chain. */
  readonly steps: number;
  readonly player: WorldTaskPlayer;
  readonly scales: ScalesStep;
}

export interface FreeScales {
  /** The button by the scales that opens them (on once his chain is done). */
  readonly spot: Spot;
  /** The scales stand as she left them (after the world is built, after his task): her last way, or the day's bag. */
  rest(): void;
  /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`). */
  readonly debug: {
    state(): { due: boolean; open: boolean; mark: string | null; on: number[]; angle: number; found: string[]; flying: boolean };
    /** The packets of the day's set, where a tap on each is measured from now. */
    packets(): { x: number; y: number; z: number; r: number }[];
    readonly set: FreeSet;
  };
}

export function createFreeScales(host: FreeScalesHost, scope: WorldScope): FreeScales {
  const { g, ws, scales } = host;
  const drawing = scales.drawing;
  const today = freeSetOf(dayKey(new Date()));
  const due = () => freeDue(ws, host.steps);
  let open = false, on: number[] = [];
  /** The ways balanced this visit: the first is answered by «another way?», another one by his word of a balance. */
  const found: string[] = [];

  const rest = () => {
    if (!due() || open || scales.spec) return;
    const kept = freeOfMark(markOf(ws, SCALES_MARK)?.v);
    const set = kept?.set ?? today, put = kept?.on ?? [];
    on = [...put];
    drawing.loadFree(set, put, freeAngle(set, put));
  };

  function play() {
    open = true; on = [];
    drawing.loadFree(today, [], freeAngle(today, []));
    let finish!: (r: TaskResult) => void;
    const done = new Promise<TaskResult>((res) => { finish = res; });
    let alive = true;
    const end = () => { if (!alive) return; alive = false; finish({ solved: false, wrong: 0 }); };
    const toggle = (i: number) => {
      if (!alive || i < 0 || i >= today.packets.length) return;
      on = on.includes(i) ? on.filter((k) => k !== i) : [...on, i];
      drawing.move(i, on.includes(i), freeAngle(today, on));
      sfx('pop');
      const way = freeWay(today, on);
      if (!way) return;
      // balanced: the beam levels once the packet lands; the way is her mark, and Tyanuchka answers a way new this visit
      scope.timeout(() => {
        if (!alive || freeWay(today, on) !== way) return;
        sfx('chime');
        g.sparks.burst(drawing.pan(1).setY(drawing.pan(1).y + 0.4), '#ffd0dc', 24, 2);
        if (setMark(ws, SCALES_MARK, freeMark(today, way), dayKey(new Date()))) g.persist();
        if (found.includes(way)) return;
        found.push(way);
        void g.speech.line((found.length === 1 ? 'tyanuchka_scales_more' : 'tyanuchka_scales_finish') as SpokenKey, 'task', 0, '🍬');
      }, 600);
    };
    const show: WorldTaskShow = {
      kind: 'scales-free', done,
      center: drawing.center, facing: drawing.facing, extent: drawing.extent,
      reach: g.touch ? 70 : 46,
      tap: (screenDist) => {
        if (!alive) return false;
        let best = -1, bd = show.reach;
        today.packets.forEach((_, i) => { const d = screenDist(drawing.choice(i).pos); if (d < bd) { bd = d; best = i; } });
        toggle(best);
        return true;
      },
      targets: () => (alive ? today.packets.map((_, i) => ({ ...drawing.choice(i), right: false, lit: false })) : []),
      // the walkthrough's door: puts the packets of the next way not found yet (nothing is wrong here)
      solve: () => {
        const next = freeWays(today).find((w) => !found.includes(w.way)) ?? freeWays(today)[0];
        for (const i of [...on]) if (!next.on.includes(i)) toggle(i);
        for (const i of next.on) if (!on.includes(i)) toggle(i);
      },
      wrong: () => false,
      mistakes: 0,
      close: end,
      update: () => {},
      state: () => ({ kind: 'scales-free', phase: alive ? 'input' : 'closed', wrongs: 0, moves: found.length, rung: 0, progress: [] }),
      progress: () => [],
      resume: () => {},
    };
    void g.task(() => host.player.play(show)).finally(() => { open = false; rest(); });
  }

  const spot: Spot = {
    pos: new THREE.Vector3(FREE_AT.x, g.groundY(FREE_AT.x, FREE_AT.z), FREE_AT.z), r: FREE_AT.r, label: 'sweet_scales_free' as never,
    on: () => due() && !open && !scales.spec && !host.player.open,
    run: play,
  };
  scope.own(() => { open = false; });
  return {
    spot,
    rest,
    debug: {
      state: () => ({ due: due(), open, mark: markOf(ws, SCALES_MARK)?.v ?? null, on: [...on], angle: drawing.angle, found: [...found], flying: drawing.flying }),
      packets: () => today.packets.map((_, i) => { const c = drawing.choice(i); return { x: c.pos.x, y: c.pos.y, z: c.pos.z, r: c.r }; }),
      set: today,
    },
  };
}

/**
 * The free scales as an episode of the world for the walkthrough (?debug, `__game.episodes`, the kind "play"; the
 * contract is told in tools/world-pass.mjs, step 4e): the button that opens them, the ways of the day's set (the packets
 * of each and the mark it leaves), the lines that answer the first and the second way.
 */
export function freeScalesEpisode(free: FreeScales) {
  const set = free.debug.set;
  return {
    id: SCALES_MARK,
    kind: 'play',
    due: () => free.debug.state().due,
    meet: { x: FREE_AT.x, z: FREE_AT.z },
    ways: freeWays(set).slice(0, 2).map((w) => ({ on: w.on, value: freeMark(set, w.way) })),
    lines: ['tyanuchka_scales_more', 'tyanuchka_scales_finish'],
    state: () => { const s = free.debug.state(); return { open: s.open, mark: s.mark, remarkDue: false, on: s.on, angle: s.angle, found: s.found, flying: s.flying }; },
    packets: () => free.debug.packets(),
  };
}
