/**
 * Chirika's own letter in the world (the rule and the places: ./postcard.ts). By her, out of her talk's reach, the action
 * button «✉️ Лист для Цвіріньки»: her sadness (`chirika_post_ask`); the cat (`sky_post_pick`) and the card of three
 * pictures - a tap picks one, any is right; an envelope floats before her with three signs drawn in the place of the
 * address (`sky_post_signs`); her map unrolls over her (`chirika_post_map`: «…А сумка в кого?»). A tap on the postbag at
 * her side (it sparkles if none comes in GLOW_S s), a breath, and in another voice `chirika_post_mine`; the envelope opens,
 * the picture shows, she hops for joy (`chirika_post_open`), the world's mark `postcard: <picture>`. From then on a corner
 * of that picture peeps out of her bag, and her word of a meeting again is of it (`chirika_post_again`, ./index.ts).
 * Walked off before the bag - it starts over; ✕ on the card - the same.
 *
 * Drawn: the bag (one mesh of vertex colours on her, always: a call more on her island), and in the scene only the
 * envelope with its signs and the map (two meshes, a canvas each).
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { propMaterial } from '../../core/materials';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { chooseOne, withdrawCard } from '../../ui/choice-card';
import { t, type SpokenKey } from '../../ui/strings';
import { artLoaded, artOf } from '../../ui/book-art';
import { BREATH_S, GLOW_S, PICTURES, POSTCARD_MARK, POST_AT, POST_R, givenUp, postcardDue, postcardOf, type Phase, type Picture } from './postcard';

/** Her lines, and the cat's two, in the order of the scene. */
export const POST_LINES = {
  ask: 'chirika_post_ask', pick: 'sky_post_pick', signs: 'sky_post_signs', map: 'chirika_post_map', mine: 'chirika_post_mine', open: 'chirika_post_open', again: 'chirika_post_again',
} as const satisfies Record<string, SpokenKey>;
const CHIRIKA = '🐦';
/** px: how near a tap takes the bag (a finger, a mouse). */
const REACH = { touch: 70, mouse: 50 } as const;
/** rad: the camera looks this far beside her while her bag is to be tapped. */
const LOOK_ASIDE = 0.3;
/** The card of the pictures (the shared card of a choice). */
const CARD = { id: 'postCard', who: '✉️', cls: 'letter-card', closeId: 'postClose' } as const;
/** The colour of each picture: the corner peeping out of her bag. */
const CORNER: Record<Picture, string> = { sun: '#ffd23f', flower: '#ff7fbf', heart: '#ff4d6d' };

/** A picture of the card on a canvas, in the square `x, y, s` (paths, not emoji: the world's canvas draws none). */
export function drawPostcard(c: CanvasRenderingContext2D, p: Picture, x: number, y: number, s: number): void {
  c.save(); c.translate(x, y); c.scale(s / 100, s / 100);
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 100, 100);
  c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
  if (p === 'sun') {
    c.strokeStyle = '#f0a020';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.beginPath(); c.moveTo(50 + Math.cos(a) * 26, 50 + Math.sin(a) * 26); c.lineTo(50 + Math.cos(a) * 40, 50 + Math.sin(a) * 40); c.stroke(); }
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(50, 50, 20, 0, Math.PI * 2); c.fill(); c.stroke();
  } else if (p === 'flower') {
    c.strokeStyle = '#3f9b46'; c.beginPath(); c.moveTo(50, 55); c.lineTo(50, 92); c.stroke();
    c.fillStyle = '#7cc46a'; c.beginPath(); c.ellipse(62, 78, 10, 5, -0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ff7fbf';
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.beginPath(); c.arc(50 + Math.cos(a) * 15, 40 + Math.sin(a) * 15, 11, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(50, 40, 9, 0, Math.PI * 2); c.fill();
  } else {
    c.fillStyle = '#ff4d6d'; c.strokeStyle = '#c92a4a';
    c.beginPath(); c.moveTo(50, 85); c.bezierCurveTo(10, 58, 14, 18, 50, 36); c.bezierCurveTo(86, 18, 90, 58, 50, 85); c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}
/** The three signs in the place of the address: a wing, a forked tail, a postbag. */
function drawSigns(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#c99a5b'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
  c.beginPath(); c.moveTo(3, 3); c.lineTo(w / 2, h * 0.42); c.lineTo(w - 3, 3); c.stroke();
  const cell = w / 3, y = h * 0.62;
  c.lineWidth = 5; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = '#4a3a6a'; c.fillStyle = '#9ad0ff';
  // a wing
  c.beginPath(); c.moveTo(cell * 0.2, y + 10); c.quadraticCurveTo(cell * 0.5, y - 40, cell * 0.85, y - 22); c.quadraticCurveTo(cell * 0.6, y - 5, cell * 0.75, y + 6); c.quadraticCurveTo(cell * 0.45, y + 2, cell * 0.2, y + 10); c.fill(); c.stroke();
  // a forked tail
  c.fillStyle = '#4a3a6a';
  c.beginPath(); c.moveTo(cell * 1.5, y - 28); c.lineTo(cell * 1.25, y + 26); c.lineTo(cell * 1.5, y + 6); c.lineTo(cell * 1.75, y + 26); c.closePath(); c.fill();
  // a postbag
  c.fillStyle = '#b5713a'; c.strokeStyle = '#6a4a2a';
  c.beginPath(); c.arc(cell * 2.5, y - 14, 18, Math.PI, 0); c.stroke();
  c.fillRect(cell * 2.5 - 24, y - 14, 48, 38); c.strokeRect(cell * 2.5 - 24, y - 14, 48, 38);
  c.fillStyle = '#ffd23f'; c.fillRect(cell * 2.5 - 6, y - 2, 12, 10);
}
/** Her map: the island in a circle, its mills, a dashed way. */
function drawMap(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = '#f6e7c1'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#a77b45'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6);
  c.fillStyle = '#bfe3a5'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.36, h * 0.34, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#7a5a3a'; c.lineWidth = 3; c.setLineDash([8, 8]);
  c.beginPath(); c.moveTo(w * 0.2, h * 0.7); c.quadraticCurveTo(w * 0.5, h * 0.3, w * 0.8, h * 0.6); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#ff9a3c';
  for (const [x, y] of [[0.35, 0.4], [0.55, 0.55], [0.68, 0.36]]) { c.beginPath(); c.moveTo(w * x, h * y - 16); c.lineTo(w * x - 9, h * y + 10); c.lineTo(w * x + 9, h * y + 10); c.closePath(); c.fill(); }
}
const canvasOf = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  if (c) draw(c);
  return cv;
};
/** The name of a picture of the card in the bank of pictures (src/ui/book-art.ts): the book's tile of her letter has it too. */
export const postArt = (p: Picture) => `sky-post-${p}`;
/** Paints the picture `p`, `s` px square: the bank's, once it is loaded, else drawn as before. */
const paintPicture = (c: CanvasRenderingContext2D, p: Picture, s: number) => {
  const img = artLoaded(postArt(p));
  if (img) c.drawImage(img, 0, 0, s, s); else drawPostcard(c, p, 0, 0, s);
};
/** The picture as a data address for the card's buttons. */
const pictureUrl = (p: Picture) => canvasOf(128, 128, (c) => paintPicture(c, p, 128)).toDataURL();

/** Her postbag: a satchel with a strap and a flap; with a postcard, its corner peeping out (vertex colours). */
function bagGeometry(corner: string | null): THREE.BufferGeometry {
  const parts: [THREE.BufferGeometry, string][] = [
    [new THREE.BoxGeometry(0.2, 0.17, 0.08), '#b5713a'],
    [new THREE.BoxGeometry(0.21, 0.07, 0.085).translate(0, 0.06, 0.005), '#8a5428'],
    [new THREE.BoxGeometry(0.035, 0.03, 0.01).translate(0, 0.035, 0.05), '#ffd23f'],
    [new THREE.TorusGeometry(0.16, 0.012, 3, 10, Math.PI).translate(0, 0.085, 0), '#6a4a2a'],
  ];
  if (corner) parts.push([new THREE.BoxGeometry(0.08, 0.07, 0.012).rotateZ(0.35).translate(0.05, 0.11, 0), corner], [new THREE.BoxGeometry(0.084, 0.012, 0.014).rotateZ(0.35).translate(0.04, 0.145, 0), '#fffaf0']);
  const geos = parts.map(([g, colour]) => {
    const p = g.index ? g.toNonIndexed() : g;
    p.deleteAttribute('uv');
    const c = new THREE.Color(colour), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    p.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return p;
  });
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (const g of geos) { pos.push(...g.getAttribute('position').array); nor.push(...g.getAttribute('normal').array); col.push(...g.getAttribute('color').array); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

export interface PostcardHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** Chirika as the world drew her. */
  readonly npc: Npc;
  readonly chainDone: () => boolean;
  /** The postcard is hers now (the world gives her her new word of a meeting again). */
  readonly done: () => void;
}

export function createPostcardPlay(host: PostcardHost, scope: WorldScope) {
  const { g, ws, npc } = host;
  const marks = (k: string) => markOf(ws, k);
  const due = () => postcardDue(host.chainDone(), marks);
  // the bank's pictures of the card, loaded ahead while the scene is still due (none in the build or no network - drawn)
  if (due()) for (const p of PICTURES) void artOf(postArt(p));
  // the bag on her side: a child of her root, so it goes as she does
  const bagMat = propMaterial(0, { roughness: 0.85, flatShading: true });
  const bag = new THREE.Mesh(bagGeometry(postcardOf(marks) ? CORNER[postcardOf(marks)!] : null), bagMat);
  bag.name = 'chirika-bag'; bag.position.set(-0.12, 0.3, 0.0); bag.rotation.y = Math.PI / 2;
  npc.actor.root.add(bag);
  // the envelope with its signs and her map: in the scene only
  const sheet = (w: number, h: number, cv: HTMLCanvasElement, name: string) => {
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }));
    m.name = name; m.visible = false; g.scene.add(m);
    return m;
  };
  const envelope = sheet(0.9, 0.6, canvasOf(300, 200, (c) => drawSigns(c, 300, 200)), 'post-envelope');
  const map = sheet(1.3, 0.9, canvasOf(260, 180, (c) => drawMap(c, 260, 180)), 'post-map');
  const card = sheet(0.6, 0.6, canvasOf(128, 128, () => {}), 'post-picture');
  let gone = false;
  scope.own(() => {
    gone = true; withdrawCard(CARD.id);
    bag.removeFromParent(); bag.geometry.dispose(); bagMat.dispose();
    for (const m of [envelope, map, card]) { m.removeFromParent(); m.geometry.dispose(); const mat = m.material as THREE.MeshBasicMaterial; mat.map?.dispose(); mat.dispose(); }
  });

  let phase: Phase = 'idle', picked: Picture | null = null, k = 0, glow = 0, said: string[] = [], run = 0;
  const say = (key: SpokenKey, who?: string) => { said.push(key); return g.speech.line(key, 'story', 0, who); };
  const before = new THREE.Vector3();
  /** A point before her, between her and the heroine, at her height and a little over. */
  const beforeHer = (up: number) => {
    const c = npc.actor.root.position, h = g.hero.root.position, d = Math.hypot(h.x - c.x, h.z - c.z) || 1;
    return before.set(c.x + ((h.x - c.x) / d) * 0.9, c.y + up, c.z + ((h.z - c.z) / d) * 0.9);
  };
  /**
   * The camera turns to Chirika (it goes where the child turns it once she walks): she is tapped here, and from where the
   * button was pressed she stood at the picture's edge, under the jump and the boost - a finger at her bag spent a star.
   * To a point beside her: straight behind the heroine, the heroine would stand before the bag.
   */
  const lookAtHer = () => {
    const h = g.hero.root.position, c = npc.actor.root.position, dx = c.x - h.x, dz = c.z - h.z, s = Math.sin(LOOK_ASIDE), k = Math.cos(LOOK_ASIDE);
    g.camTurn = { x: h.x + dx * k + dz * s, z: h.z - dx * s + dz * k };
  };
  const faceHer = (m: THREE.Object3D) => { const h = g.hero.root.position; m.lookAt(h.x, m.position.y, h.z); };
  const reset = () => { phase = 'idle'; picked = null; k = 0; glow = 0; run++; withdrawCard(CARD.id); for (const m of [envelope, map, card]) m.visible = false; };

  const ask = async () => {
    if (gone || phase !== 'idle' || !due()) return;
    const me = ++run;
    phase = 'ask'; said = [];
    sfx('chime');
    await say(POST_LINES.ask, CHIRIKA);
    if (gone || me !== run) return;
    phase = 'pick';
    void say(POST_LINES.pick);
    const i = await chooseOne(CARD, PICTURES.map((p) => ({ id: `post-${p}`, icon: `<img src="${pictureUrl(p)}" alt="" width="64" height="64" style="vertical-align:middle">`, text: t(`sky_post_${p}`), data: { picture: p } })));
    if (gone || me !== run) return;
    if (i < 0) { reset(); return; }
    picked = PICTURES[i];
    sfx('pop');
    phase = 'signs';
    lookAtHer();
    envelope.position.copy(beforeHer(0.5)); faceHer(envelope); envelope.visible = true;
    g.sparks.burst(envelope.position.clone(), '#fff3b0', 14, 1.2);
    await say(POST_LINES.signs);
    if (gone || me !== run) return;
    phase = 'map';
    map.position.copy(npc.actor.root.position).setY(npc.actor.root.position.y + 1.3); faceHer(map); map.visible = true;
    await say(POST_LINES.map, CHIRIKA);
    if (gone || me !== run) return;
    phase = 'bag'; glow = 0;
    lookAtHer();
  };
  /** The bag tapped: the map rolls up; her word comes after a breath of game time (update). */
  const tapBag = () => {
    phase = 'mine'; k = 0;
    sfx('pop');
    map.visible = false;
  };
  const open = async () => {
    const me = run;
    phase = 'open';
    await say(POST_LINES.mine, CHIRIKA);
    if (gone || me !== run || !picked) return;
    // the envelope opens: the picture in its place
    const cv = canvasOf(128, 128, (c) => paintPicture(c, picked!, 128));
    const mat = card.material as THREE.MeshBasicMaterial;
    mat.map?.dispose(); mat.map = new THREE.CanvasTexture(cv); mat.map.colorSpace = THREE.SRGBColorSpace; mat.needsUpdate = true;
    card.position.copy(envelope.position); card.quaternion.copy(envelope.quaternion); card.visible = true; envelope.visible = false;
    k = 0;
    sfx('good');
    g.sparks.burst(card.position.clone(), '#ffd1ec', 26, 2.2);
    if (setMark(ws, POSTCARD_MARK, picked, dayKey(new Date()))) g.persist();
    bag.geometry.dispose(); bag.geometry = bagGeometry(CORNER[picked]);
    await say(POST_LINES.open, CHIRIKA);
    if (gone || me !== run) return;
    phase = 'done';
    card.visible = false;
    host.done();
  };

  const spot: Spot = { pos: new THREE.Vector3(POST_AT.x, g.groundY(POST_AT.x, POST_AT.z), POST_AT.z), r: POST_R, label: 'sky_post_help', on: () => due() && phase === 'idle' && !g.busy, run: () => { void ask(); } };
  const at = new THREE.Vector3();

  return {
    spot,
    /** She is in the scene: her talk waits. */
    on: () => phase !== 'idle' && phase !== 'done',
    /** A tap no task took: the bag at her side, while she wonders whose it is. */
    tap(screenDist: (p: THREE.Vector3) => number): boolean {
      if (phase !== 'bag') return false;
      bag.getWorldPosition(at);
      if (screenDist(at) > (g.touch ? REACH.touch : REACH.mouse)) return false;
      tapBag();
      return true;
    },
    update(dt: number) {
      if (gone) return;
      if (givenUp(phase, g.hero.root.position)) { reset(); return; }
      if (phase === 'bag') {
        // no tap yet: the bag sparkles now and then
        glow += dt;
        if (glow > GLOW_S && Math.floor(glow) !== Math.floor(glow - dt)) g.sparks.burst(bag.getWorldPosition(at).clone(), '#fff3b0', 8, 0.6);
      } else if (phase === 'mine') {
        k += dt;
        if (k >= BREATH_S) void open();
      } else if (phase === 'open' && card.visible) {
        // she hops for joy while the picture shows
        k += dt;
        npc.actor.root.position.y = npc.pos.y + Math.abs(Math.sin(k * 7)) * 0.18 * Math.max(0, 1 - k / 1.5);
      }
    },
    /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`, kind "postcard"). */
    debug: {
      state: () => {
        bag.getWorldPosition(at);
        return { due: due(), phase, picked, mark: markOf(ws, POSTCARD_MARK)?.v ?? null, said: [...said], busy: g.busy, bag: { x: at.x, y: at.y, z: at.z }, corner: !!postcardOf(marks), glowing: phase === 'bag' && glow > GLOW_S };
      },
    },
    labels: { help: () => t('sky_post_help') },
  };
}
export type PostcardPlay = ReturnType<typeof createPostcardPlay>;

/** Her letter as an episode of the world for the walkthrough (?debug, `__game.episodes`; the kind "postcard", tools/world-pass.mjs). */
export function postcardEpisode(play: PostcardPlay) {
  return {
    id: POSTCARD_MARK,
    kind: 'postcard',
    due: () => play.debug.state().due,
    meet: { ...POST_AT },
    values: [...PICTURES],
    get helpLabel() { return play.labels.help(); },
    lines: { ...POST_LINES },
    away: { x: 0, z: 6 },
    state: () => play.debug.state(),
  };
}
