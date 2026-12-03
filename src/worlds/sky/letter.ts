/**
 * Chirika's letter by a picture in the Sky Islands (PLAY-51; the rule is ./letter-rule.ts): the envelope by the crossing
 * of the bridges, its card with the picture of the island, the post of pictures while she carries it, the mailboxes of
 * the three islands with their flags, Chirika's two lines.
 *
 * Its draw (the sky's frame with Pip, his grandpa, the airship and Pushok, who comes after Chirika's chain, is 110 calls
 * of 112 - tools/sky-grey.mjs --budget; the lead's word of 2026-12-03: no more than 110 with this): the envelope, the
 * mailboxes and the flags are drawn in the mesh of the white clouds of Pip's command (./en-places.ts) - one mesh of vertex
 * colours as before, no call more - built again when one of them changes (an envelope taken, a flag raised: a few times a day);
 * the post of pictures is one mesh more (a canvas of the three pictures and the wood), standing only while she carries the
 * letter on the castle island - from the other islands it is not drawn.
 *
 * The pictures are drawn by paths on a canvas, not emoji (the world's canvas draws no emoji: src/core/canvas-text.ts), and
 * the card shows the same pictures, so the one on the envelope is the one on the board.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../game/context';
import { dailyDay } from '../../game/daily-find';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { signpostOf } from '../../game/signpost-world';
import { markOf, setMark } from '../../game/marks';
import { cardsBusy, cardsHeld, chooseOne, withdrawCard } from '../../ui/choice-card';
import { letterChip, placeChip } from '../../ui/letter-card';
import { t } from '../../ui/strings';
import type { SpokenKey } from '../../ui/strings';
import { READ_PLACES, SIGN_POST, whiteCloudsGeometry } from './en-places';
import { ISLANDS } from './layout';
import { DELIVERED, LETTER_ISLANDS, delivers, lastLetter, letterDue, letterMark, picturePost, type LetterIsland } from './letter-rule';

/** Where the envelope lies: on a stool by the signpost, out of the post's way. */
export const ENVELOPE = { x: -0.4, z: -3.4 } as const;
/** The mailbox of each island: by the bridge from the castle, off its way, inside the rail; the flag's pole beside it. */
export const MAILBOXES: Readonly<Record<LetterIsland, { readonly x: number; readonly z: number }>> = {
  mills: { x: 85, z: -4 }, pier: { x: 4, z: 88 }, observatory: { x: 4, z: -87 },
};
/** m of the action button round the envelope and a mailbox. */
export const ENVELOPE_R = 1.6, MAILBOX_R = 2.2;
/** The flag: its pole's height, its size, m (seen from the middle of its bridge, over the bubble: tools/world-pass.mjs). */
export const FLAG = { pole: 8, w: 3.2, h: 2 } as const;
/** Chirika's lines: as she takes the letter, as it is in its mailbox. */
export const LETTER_LINES = { go: 'chirika_letter_go', done: 'chirika_letter_done' } as const satisfies Record<string, SpokenKey>;
const CHIRIKA = '🐦';
/**
 * ms her bubble stays: a line with no hold keeps its bubble until another line comes, and with every chain done the sky
 * says nothing more - «Лист дійшов!» stood over the screen (and over the flag) for good (the red gate of 2026-12-04).
 */
export const LETTER_HOLD = 6000;
/** Chirika says a line of her letter: her face, her bubble held LETTER_HOLD, as the story says it (not turned away). */
export const sayLetter = (speech: Pick<Game['speech'], 'line'>, key: (typeof LETTER_LINES)[keyof typeof LETTER_LINES]) =>
  speech.line(key, 'story', LETTER_HOLD, CHIRIKA);

/** The card of the envelope (the shared card of a choice, src/ui/choice-card.ts): its picture and «Віднесу!», and ✕. */
const CARD = { id: 'letterCard', who: CHIRIKA, cls: 'letter-card', closeId: 'letterClose' } as const;

/** The picture of an island on a canvas, in the square `x, y, s`: the windmill, the airship of the pier, the observatory. */
export function drawPicture(c: CanvasRenderingContext2D, island: LetterIsland, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y); c.scale(s / 100, s / 100);
  c.fillStyle = '#cfe8ff'; c.beginPath(); c.roundRect(2, 2, 96, 96, 14); c.fill();
  c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#3d2a1a';
  if (island === 'mills') {
    // a white tower with a red roof, four orange sails
    c.fillStyle = '#f4efe6'; c.beginPath(); c.moveTo(38, 90); c.lineTo(62, 90); c.lineTo(56, 42); c.lineTo(44, 42); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d9534a'; c.beginPath(); c.moveTo(40, 44); c.lineTo(60, 44); c.lineTo(50, 32); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ff9a3c';
    for (let k = 0; k < 4; k++) {
      c.save(); c.translate(50, 40); c.rotate(Math.PI / 4 + (k * Math.PI) / 2);
      c.beginPath(); c.rect(-5, 4, 10, 30); c.fill(); c.stroke(); c.restore();
    }
    c.fillStyle = '#3d2a1a'; c.beginPath(); c.arc(50, 40, 3.5, 0, Math.PI * 2); c.fill();
  } else if (island === 'pier') {
    // the airship: a red balloon over a brown hull, ropes between
    c.fillStyle = '#e8524a'; c.beginPath(); c.ellipse(50, 36, 34, 22, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(34, 54); c.lineTo(38, 70); c.moveTo(66, 54); c.lineTo(62, 70); c.stroke();
    c.fillStyle = '#9a6233'; c.beginPath(); c.moveTo(22, 70); c.lineTo(78, 70); c.lineTo(68, 86); c.lineTo(32, 86); c.closePath(); c.fill(); c.stroke();
  } else {
    // the observatory: a tower with a dome and a star over it
    c.fillStyle = '#e9e4f5'; c.beginPath(); c.rect(36, 46, 28, 44); c.fill(); c.stroke();
    c.fillStyle = '#7d6bd1'; c.beginPath(); c.arc(50, 46, 18, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffd54a'; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 5 : 11;
      c.lineTo(50 + Math.cos(a) * r, 16 + Math.sin(a) * r);
    }
    c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}

const pictures = new Map<LetterIsland, string>();
/** The picture as an image's address, for the card and the chip. */
export function pictureUrl(island: LetterIsland): string {
  let url = pictures.get(island);
  if (!url) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 160;
    drawPicture(cv.getContext('2d')!, island, 0, 0, 160);
    url = cv.toDataURL();
    pictures.set(island, url);
  }
  return url;
}

/** `geo` with only position, normal and a colour (all one), indexed: a part of a mesh of vertex colours. */
function part(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', geo.getAttribute('position'));
  out.setAttribute('normal', geo.getAttribute('normal'));
  const n = geo.getAttribute('position').count, c = new THREE.Color(colour), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(geo.index ?? [...Array(n).keys()]);
  return out;
}

/**
 * The things of the letters as one geometry: each island's mailbox (a post, a blue box) and the pole of its flag, the
 * flag up on the islands in `raised`, the envelope on its stool when `envelope`.
 */
export function letterGeometry(groundY: (x: number, z: number) => number, raised: readonly LetterIsland[], envelope: boolean, clouds?: THREE.BufferGeometry): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = clouds ? [part(clouds, '#ffffff')] : [];
  for (const island of LETTER_ISLANDS) {
    const b = MAILBOXES[island], y = groundY(b.x, b.z);
    parts.push(part(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 6).translate(b.x, y + 0.5, b.z), '#8a5a2b'));
    parts.push(part(new THREE.BoxGeometry(0.5, 0.36, 0.34).translate(b.x, y + 1.15, b.z), '#4f8fe8'));
    const px = b.x + 0.45;
    parts.push(part(new THREE.CylinderGeometry(0.06, 0.08, FLAG.pole, 6).translate(px, y + FLAG.pole / 2, b.z), '#dcdcdc'));
    if (raised.includes(island)) {
      parts.push(part(new THREE.BoxGeometry(FLAG.w, FLAG.h, 0.04).translate(px + FLAG.w / 2, y + FLAG.pole - FLAG.h / 2, b.z), '#e8524a'));
    }
  }
  if (envelope) {
    const y = groundY(ENVELOPE.x, ENVELOPE.z);
    parts.push(part(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 8).translate(ENVELOPE.x, y + 0.275, ENVELOPE.z), '#c99a5b'));
    parts.push(part(new THREE.BoxGeometry(0.52, 0.04, 0.36).translate(ENVELOPE.x, y + 0.57, ENVELOPE.z), '#fff8ec'));
    parts.push(part(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10).translate(ENVELOPE.x, y + 0.6, ENVELOPE.z), '#d9534a'));
  }
  const geo = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  geo.computeBoundingSphere();
  return geo;
}

/** The atlas of the post of pictures: the three pictures, the wood and the gold, each its square of the canvas. */
const ATLAS: Readonly<Record<LetterIsland | 'wood' | 'gold', readonly [number, number]>> = {
  mills: [0, 0], pier: [0.5, 0], observatory: [0, 0.5], wood: [0.5, 0.5], gold: [0.75, 0.75],
};
function atlasTexture(): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const c = cv.getContext('2d')!;
  for (const island of LETTER_ISLANDS) { const [u, v] = ATLAS[island]; drawPicture(c, island, u * 512, v * 512, 256); }
  c.fillStyle = '#c99a5b'; c.fillRect(256, 256, 256, 256);
  c.fillStyle = '#ffd54a'; c.fillRect(384, 384, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
  return tex;
}
/** The UVs of `geo` into the square of `key` (the whole square for a picture, its middle for a plain colour). */
function toAtlas(geo: THREE.BufferGeometry, key: keyof typeof ATLAS, whole = false): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute, [u0, v0] = ATLAS[key], s = key === 'gold' ? 0.25 : 0.5;
  for (let i = 0; i < uv.count; i++) {
    if (whole) uv.setXY(i, u0 + uv.getX(i) * s, v0 + (1 - uv.getY(i)) * s);
    else uv.setXY(i, u0 + s / 2, v0 + s / 2);
  }
  return geo;
}

/** The post of pictures at the crossing: a pole, a board with each island's picture pointing to its bridge, a golden ball. */
export function picturePostMesh(groundY: (x: number, z: number) => number): THREE.Mesh {
  const at = SIGN_POST, y = groundY(at.x, at.z);
  const parts: THREE.BufferGeometry[] = [toAtlas(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 8).translate(0, 1.3, 0), 'wood')];
  LETTER_ISLANDS.forEach((island, i) => {
    const place = READ_PLACES.find((p) => p.id === island)!;
    const yaw = Math.atan2(place.x - at.x, place.z - at.z);
    // the board: its faces the picture, its edges wood; turned so its far end points to the bridge
    const board = new THREE.BoxGeometry(0.85, 0.7, 0.05);
    const front = board.groups.slice(4).flatMap((g) => [g.start, g.count]);
    const uv = board.getAttribute('uv') as THREE.BufferAttribute;
    const idx = board.index!;
    const onFace = new Set<number>();
    for (let k = 0; k < 2; k++) for (let j = front[k * 2]; j < front[k * 2] + front[k * 2 + 1]; j++) onFace.add(idx.getX(j));
    const [u0, v0] = ATLAS[island], [wu, wv] = ATLAS.wood;
    for (let v = 0; v < uv.count; v++) {
      if (onFace.has(v)) uv.setXY(v, u0 + uv.getX(v) * 0.5, v0 + (1 - uv.getY(v)) * 0.5);
      else uv.setXY(v, wu + 0.25, wv + 0.25);
    }
    board.translate(0.5, 2.15 - i * 0.78, 0).rotateY(yaw - Math.PI / 2);
    parts.push(board);
  });
  parts.push(toAtlas(new THREE.SphereGeometry(0.18, 12, 8).translate(0, 2.75, 0), 'gold'));
  const geo = mergeGeometries(parts.map((p) => { const o = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) o.setAttribute(a, p.getAttribute(a)); o.setIndex(p.index); return o; }), false)!;
  parts.forEach((p) => p.dispose());
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: atlasTexture(), roughness: 0.9 }));
  mesh.position.set(at.x, y, at.z);
  mesh.name = 'letter-post';
  return mesh;
}

export interface SkyLetter {
  readonly spots: readonly Spot[];
  update(canMove: boolean): void;
  debug(): LetterDebug;
}
export interface LetterDebug {
  envelope: { x: number; z: number };
  mailboxes: typeof MAILBOXES;
  /** The flag's middle over each mailbox's ground (its cloth), and its size: what the pass looks for from a bridge. */
  flag: { dx: number; dy: number; w: number; h: number };
  /** The measures' door (tools/sky-grey.mjs --budget): she carries today's letter at once, no card; false - none due. */
  carry(): boolean;
  state(): { due: LetterIsland | null; carried: LetterIsland | null; card: boolean; post: boolean; chip: boolean; flags: LetterIsland[]; days: Partial<Record<LetterIsland, string>> };
}

/** The letter in the sky: `chainDone` - Chirika's chain is done. */
export function createSkyLetter(g: Game, scope: WorldScope, chainDone: () => boolean): SkyLetter {
  const ws = g.ws, read = (key: string) => markOf(ws, key);
  const due = () => letterDue(chainDone(), read, dailyDay());
  const raised = () => LETTER_ISLANDS.filter((i) => lastLetter(read, i) !== null);
  let carried: LetterIsland | null = null, card = false, shape = '';
  // the white clouds' cloth (src/core/style.ts: matte), the letters' things in its colours; no shadow: the mesh reaches
  // every island, so its shadow would be a call wherever she stands (the clouds hang over the sea of clouds, it was not seen)
  const clouds = whiteCloudsGeometry(g.groundY);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  mesh.name = 'white-clouds-letters';
  g.scene.add(mesh);
  const post = picturePostMesh(g.groundY);
  post.visible = false;
  g.scene.add(post);
  const chip = letterChip();
  scope.own(() => {
    g.scene.remove(mesh, post);
    mesh.geometry.dispose(); clouds.dispose(); (mesh.material as THREE.Material).dispose();
    post.geometry.dispose(); const m = post.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose();
    chip.remove();
    withdrawCard(CARD.id);
  });
  /** The mesh built again when what it shows has changed. */
  const rebuild = () => {
    const flags = raised(), envelope = due() !== null && carried === null;
    const now = `${flags.join()}|${envelope}`;
    if (now === shape) return;
    shape = now;
    mesh.geometry.dispose();
    mesh.geometry = letterGeometry(g.groundY, flags, envelope, clouds);
  };
  rebuild();
  const ground = (p: { x: number; z: number }) => new THREE.Vector3(p.x, g.groundY(p.x, p.z), p.z);
  const take = async () => {
    const to = due();
    if (!to || carried || card) return;
    card = true;
    const picked = await chooseOne(CARD, [{ id: 'letterTake', icon: `<img src="${pictureUrl(to)}" alt="" width="72" height="72" style="vertical-align:middle">`, text: t('sky_letter_take'), data: { island: to } }]);
    card = false;
    if (picked !== 0 || due() !== to) return;
    carried = to;
    chip.src = pictureUrl(to); chip.dataset.island = to;
    rebuild();
    void sayLetter(g.speech, LETTER_LINES.go);
  };
  const put = (island: LetterIsland) => {
    if (!delivers(carried, island)) return;
    setMark(ws, letterMark(island), DELIVERED, dailyDay());
    carried = null;
    g.persist();
    rebuild();
    void sayLetter(g.speech, LETTER_LINES.done);
  };
  // not over a trade, the dare or another card of a choice, nor while another card holds the place (the lead's word of 2026-12-03)
  const free = () => !cardsBusy() && !cardsHeld(CARD.id) && !card;
  const spots: Spot[] = [
    { pos: ground(ENVELOPE), r: ENVELOPE_R, label: 'take', on: () => due() !== null && carried === null && free(), run: () => { void take(); } },
    ...LETTER_ISLANDS.map((island): Spot => ({ pos: ground(MAILBOXES[island]), r: MAILBOX_R, label: 'sky_letter_put', on: () => carried === island && free(), run: () => put(island) })),
  ];
  const signTask = () => signpostOf(g) !== undefined;
  const onCastle = () => { const h = g.hero.root.position; return Math.hypot(h.x - ISLANDS.castle.x, h.z - ISLANDS.castle.z) < ISLANDS.castle.r + 3; };
  return {
    spots,
    update(canMove) {
      const pics = picturePost(carried !== null, signTask());
      post.visible = pics && onCastle();
      const shown = pics && !g.busy && canMove;
      chip.classList.toggle('hidden', !shown);
      if (shown) placeChip(chip);
    },
    debug: () => ({
      envelope: { ...ENVELOPE }, mailboxes: MAILBOXES, flag: { dx: 0.45 + FLAG.w / 2, dy: FLAG.pole - FLAG.h / 2, w: FLAG.w, h: FLAG.h },
      carry: () => { const to = due(); if (!to || carried) return false; carried = to; chip.src = pictureUrl(to); rebuild(); return true; },
      state: () => ({
        due: due(), carried, card, post: post.visible, chip: !chip.classList.contains('hidden'), flags: raised(),
        days: Object.fromEntries(LETTER_ISLANDS.map((i) => [i, lastLetter(read, i)]).filter(([, d]) => d)) as Partial<Record<LetterIsland, string>>,
      }),
    }),
  };
}
