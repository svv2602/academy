/**
 * The signpost played in a world (LEARN-40; the rule is ./worldtasks/signpost.ts): the post with its boards stands where
 * it is set, each board turned toward its place, a golden ball on its top; near the post (SIGN_CARD_NEAR) a card shows
 * the picture of the place to go to and repeats the boards top to bottom, as the post has them (at level 3 each with its
 * picture: a canvas of the world draws the game's font, not the device's emoji). She walks by herself - the heroine is not held, the camera
 * is her own; the close button takes the task back. Solved or closed, the post and the card go.
 *
 * `runSignpost` is the one way in: a request (Pip's in the sky, WORLD-27), a scroll of the day (PLAY-42) or the debug door
 * starts it, and it records the skill `read` (its answer for the parents' report with it) and the subject of reading; the
 * stars are the caller's. One post at a time: a second call while one stands ends at once, unsolved.
 *
 * The game's frame (./loop.ts) feeds the post every frame and asks it first where the sparkles lead (`signpostOf`):
 * nothing of a world is wired for it, so a scroll of any world can set one.
 */
import * as THREE from 'three';
import { noteSubject } from '../s2/subjects';
import { canvasFont, labelTexture } from '../core/canvas-text';
import { lang, type SpokenKey } from '../ui/strings';
import { el, hideAnswers, showClose } from '../ui/ui';
import type { Game } from './context';
import type { WorldScope } from './scope';
import { recordTask } from './skills';
import { SIGN_CARD_NEAR, SIGN_LINES, boardText, pickSignTarget, signpost, type ReadKind, type ReadPlace, type SignpostShow } from './worldtasks/signpost';

/** The picture of each kind of place: on the card and over the post (the scrolls' panel may take the same). */
export const READ_PICTURE: Readonly<Record<ReadKind, string>> = {
  pond: '💧', house: '🏠', flowers: '🌷', mushroom: '🍄', stream: '🌊', glade: '🌿', bridge: '🌉', tree: '🌳', stone: '🪨', well: '🪣',
  shell: '🐚', cake: '🎂', cloud: '☁️', mill: '🌬️', tower: '🔭', pier: '⚓',
};

/** The face of the task's lines: the cat asks. */
const CAT = '🐱';
/** m in front of her where a post stands when nobody says where. */
const POST_AHEAD = 2.5;
/** ms each board of the card is lit at the first rung, one after the other. */
const LIGHT_MS = 900;

export interface SignpostRun { readonly solved: boolean; readonly wrong: number }

interface Standing {
  readonly show: SignpostShow;
  readonly post: THREE.Group;
  readonly at: { x: number; z: number };
  readonly card: HTMLElement;
  readonly scope: WorldScope;
}

const standing = new WeakMap<Game, Standing>();
/** The post of `g` standing now, for the frame and the debug door; undefined - none. */
export const signpostOf = (g: Game): SignpostFrame | undefined => {
  const s = standing.get(g);
  return s && frameOf(g, s);
};

export interface SignpostFrame {
  readonly show: SignpostShow;
  /** Every frame: she walks by herself (else nothing is counted), the card near the post, the close button kept. */
  update(time: number, canMove: boolean): void;
  /** Where the sparkles lead: nowhere until the last rung. */
  goal(): THREE.Vector3 | null;
}

const sparks = new THREE.Vector3();
function frameOf(g: Game, s: Standing): SignpostFrame {
  return {
    show: s.show,
    update(time, canMove) {
      const hero = g.hero.root.position;
      s.show.update(hero, time, canMove && !g.busy);
      const near = Math.hypot(hero.x - s.at.x, hero.z - s.at.z) < SIGN_CARD_NEAR;
      s.card.classList.toggle('hidden', !near || g.busy);
      if (near && !g.busy) placeCard(s.card);
      lightCard(s, time);
      if (!g.busy && el.answersClose.classList.contains('hidden')) showClose(() => s.show.close());
    },
    goal() {
      const p = s.show.goal();
      return p && sparks.set(p.x, g.groundY(p.x, p.z), p.z);
    },
  };
}

/** m of screen, px: the card's top when nothing is over it, and its gap below the cat's bubble. */
const CARD_TOP = 64, CARD_GAP = 8;
/**
 * The card under the cat's bubble when the two would meet (a phone held upright: both are at the top), else at CARD_TOP:
 * the bubble keeps its place, the card makes room.
 */
function placeCard(card: HTMLElement) {
  const bubble = el.bubble.classList.contains('hidden') ? null : el.bubble.getBoundingClientRect();
  card.style.top = `${CARD_TOP}px`;
  if (!bubble) return;
  const c = card.getBoundingClientRect();
  const meet = c.left < bubble.right && bubble.left < c.right && c.top < bubble.bottom && bubble.top < c.bottom;
  if (meet) card.style.top = `${Math.round(bubble.bottom + CARD_GAP)}px`;
}

/** The card's boards by the rung: 1 - lit one after the other, round and round; 2 - the goal's lit; else none. */
function lightCard(s: Standing, time: number) {
  const rows = [...s.card.querySelectorAll<HTMLElement>('[data-board]')];
  const rung = s.show.rung();
  const lit = rung === 1 ? Math.floor((time * 1000) / LIGHT_MS) % rows.length : -1;
  rows.forEach((r, i) => {
    const on = rung === 2 ? r.dataset.board === s.show.target.id : i === lit;
    if ((r.dataset.lit === '1') !== on) { r.dataset.lit = on ? '1' : '0'; r.style.background = on ? '#fff3a8' : 'transparent'; }
  });
  s.card.dataset.rung = String(rung);
}

/** A board's texture: its words in the game's font (../core/canvas-text.ts), on the wood of the board. */
function boardTexture(p: ReadPlace): THREE.Texture | null {
  const text = boardText(p, lang === 'ru' ? 'ru' : 'uk');
  return labelTexture(512, 128, canvasFont(800, 60), text, (x) => {
    x.fillStyle = '#c99a5b'; x.fillRect(0, 0, 512, 128);
    x.fillStyle = '#4a2c12'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 256, 68, 490);
  });
}

/** The post at `at`: a pole, its boards top to bottom each turned toward its place, a golden ball on its top. */
function buildPost(g: Game, show: SignpostShow, at: { x: number; z: number }): THREE.Group {
  const post = new THREE.Group();
  post.name = 'signpost';
  post.position.set(at.x, g.groundY(at.x, at.z), at.z);
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5a2b', roughness: 0.9 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 8).translate(0, 1.3, 0), wood);
  pole.castShadow = true;
  post.add(pole);
  show.boards.forEach((p, i) => {
    const face = new THREE.MeshStandardMaterial({ map: boardTexture(p), roughness: 0.9 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.32, 0.05), [wood, wood, wood, wood, face, face]);
    // its pointed end toward its place: the board sticks out of the pole on that side
    const yaw = Math.atan2(p.x - at.x, p.z - at.z);
    const arm = new THREE.Group();
    arm.rotation.y = yaw - Math.PI / 2;
    board.position.set(0.55, 2.2 - i * 0.42, 0);
    board.name = `signpost-board-${p.id}`;
    arm.add(board);
    post.add(arm);
  });
  // the place to go to, over the post: a golden ball, as the marks over those who wait for her (its picture is the card's)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffd54a', emissive: '#a07800', roughness: 0.4 }));
  ball.position.y = 2.75; ball.name = 'signpost-goal';
  post.add(ball);
  g.scene.add(post);
  return post;
}

/** The card of the boards: the goal's picture, then the boards top to bottom, as the post has them. */
function buildCard(show: SignpostShow, goalText?: { uk: string; ru: string }): HTMLElement {
  const card = document.createElement('div');
  card.id = 'signCard';
  card.className = 'hidden';
  card.setAttribute('aria-live', 'polite');
  Object.assign(card.style, {
    position: 'fixed', top: `${CARD_TOP}px`, left: '50%', transform: 'translateX(-50%)', zIndex: '6', pointerEvents: 'none',
    background: '#fff8ec', border: '3px solid #c99a5b', borderRadius: '14px', padding: '6px 14px', maxWidth: '60vw',
    fontSize: '20px', fontWeight: '800', color: '#4a2c12', textAlign: 'center',
  } satisfies Partial<CSSStyleDeclaration>);
  const goal = document.createElement('div');
  goal.className = 'sign-goal';
  // a scroll of the day (PLAY-42) names the place in words: its text, not the picture that would give it away
  goal.textContent = goalText ? goalText[lang === 'ru' ? 'ru' : 'uk'] : READ_PICTURE[show.target.kind];
  goal.style.fontSize = goalText ? '22px' : '28px';
  if (goalText) card.style.maxWidth = '86vw';      // a sentence to read is wider than a picture: upright it would run tall
  card.append(goal);
  for (const p of show.boards) {
    const row = document.createElement('div');
    row.dataset.board = p.id;
    row.style.borderRadius = '8px'; row.style.padding = '2px 8px'; row.style.margin = '2px 0';
    row.textContent = `${show.pictures ? `${READ_PICTURE[p.kind]} ` : ''}${boardText(p, lang === 'ru' ? 'ru' : 'uk')}`;
    card.append(row);
  }
  document.body.append(card);
  return card;
}

/**
 * A signpost leading to `o.place` (one of the world's `readPlaces`) at the level `o.level` of `read`, its post at `o.from`
 * (absent: POST_AHEAD m in front of her): settles solved once she has come, unsolved once closed or the world is left.
 * The skill `read` is recorded when it is solved. A scroll of the day (PLAY-42) hands `goal` - the card shows its words
 * in place of the picture of the place - and `ask`, the cat's question in place of the signpost's.
 */
export async function runSignpost(g: Game, scope: WorldScope, o: {
  place: ReadPlace; level: number; from?: { x: number; z: number }; goal?: { uk: string; ru: string }; ask?: SpokenKey;
}): Promise<SignpostRun> {
  const places = g.world.readPlaces ?? [];
  if (standing.has(g) || !places.some((p) => p.id === o.place.id)) return { solved: false, wrong: 0 };
  const hero = g.hero.root.position, h = g.hero.heading;
  const at = o.from ?? { x: hero.x + Math.sin(h) * POST_AHEAD, z: hero.z + Math.cos(h) * POST_AHEAD };
  const hooks = g.hooksFor(CAT);
  const show = signpost(scope, { wrong: hooks.wrong, hint: (key) => g.speech.hintLine(key) }, { places, target: o.place, from: at, level: o.level, rng: g.rng });
  const s: Standing = { show, post: buildPost(g, show, at), at, card: buildCard(show, o.goal), scope };
  standing.set(g, s);
  const clear = () => {
    if (standing.get(g) !== s) return;
    standing.delete(g);
    g.scene.remove(s.post);
    s.post.traverse((m) => {
      const mesh = m as THREE.Mesh;
      mesh.geometry?.dispose();
      for (const mat of [mesh.material].flat()) if (mat) { (mat as THREE.MeshStandardMaterial).map?.dispose(); mat.dispose(); }
    });
    s.card.remove();
    if (!g.busy) hideAnswers();
  };
  // a world left while the post stands: the task is taken back, nothing of it stays
  scope.own(() => { show.close(); clear(); });
  showClose(() => show.close());
  void hooks.prompt(o.ask ?? SIGN_LINES.ask);
  try {
    const res = await show.done;
    if (res.solved) {
      recordTask(g.save, 'read', res.wrong, false, { type: 'signpost' });
      noteSubject(g.save, 'read');     // a task of the world passes by the planner: the ring of the last subjects is told here
      g.persist();
    }
    return { solved: res.solved, wrong: res.wrong };
  } finally { clear(); }
}

/**
 * The debug door of the walkthrough (a world's `more.signpost`, ?debug only): `start(level, id?)` sets a post at `post`
 * leading to the place `id` (absent: one in its ring by the game's randomness), settling into `last`; `state()` - the
 * post standing now: its target, its boards in order, the rung, the card shown, its course; `solve()` / `wrong()` /
 * `close()` act on it as the task's own debug door does.
 */
export function signpostDebug(g: Game, scope: WorldScope, post: { readonly x: number; readonly z: number }) {
  let last: SignpostRun | null = null;
  const now = () => standing.get(g);
  return {
    post: { x: post.x, z: post.z },
    get places() { return (g.world.readPlaces ?? []).map((p) => ({ id: p.id, x: p.x, z: p.z, r: p.r ?? null })); },
    start(level = 3, id?: string): boolean {
      const places = g.world.readPlaces ?? [];
      const place = id ? places.find((p) => p.id === id) : pickSignTarget(places, post, g.rng);
      if (!place || now()) return false;
      last = null;
      void runSignpost(g, scope, { place, level, from: post }).then((r) => { last = r; });
      return true;
    },
    state() {
      const s = now();
      if (!s) return null;
      return {
        target: s.show.target.id, boards: s.show.boards.map((p) => p.id), pictures: s.show.pictures,
        card: !s.card.classList.contains('hidden'), lit: [...s.card.querySelectorAll<HTMLElement>('[data-lit="1"]')].map((r) => r.dataset.board),
        ...s.show.state(),
      };
    },
    get last() { return last; },
    solve: () => now()?.show.solve(),
    wrong: () => now()?.show.wrong() ?? false,
    close: () => now()?.show.close(),
  };
}
