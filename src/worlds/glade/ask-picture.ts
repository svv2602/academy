import * as THREE from 'three';
import type { WorldScope } from '../../game/scope';
import { iconOf } from '../../game/build/icons';
import { ASK_PIECE, type AskKind } from '../../game/glade-plot';

/**
 * The picture of what Вушко asks for, over his head while the ask is hers (./vushko.ts): one sprite, a cream bubble with the
 * piece as the bar of the building and the card of the ask show it; the carrot and the house, no pieces, are drawn here.
 */
/** m: its size, its middle over his feet (over his ears and the heart of his joy, ./heart.ts). */
export const PICTURE_SIZE = 1.15, PICTURE_UP = 1.5;
/** The canvas is drawn in units of PX, at SHARP px a unit. */
const PX = 128, SHARP = 2;
/** The tint of the bubble: under the bloom's threshold in the noon light. */
const TINT = '#f2ebdc';
/** The part of a picture shown (from its left, its top, its side; of 1), where the whole says little so small: the lantern without its post. */
const PART: Partial<Record<AskKind, readonly [number, number, number]>> = { lamp: [0.2, 0, 0.62] };

type Ctx = CanvasRenderingContext2D;
function shape(x: Ctx, colour: string, points: readonly (readonly [number, number])[]) {
  x.fillStyle = colour; x.beginPath();
  points.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
  x.closePath(); x.fill();
}
function bubble(x: Ctx) {
  x.clearRect(0, 0, PX, PX);
  x.fillStyle = '#fff4dc'; x.strokeStyle = '#b98560'; x.lineWidth = 5; x.lineJoin = 'round';
  // the tail first, then the round over its root
  x.beginPath(); x.moveTo(50, 100); x.lineTo(64, 124); x.lineTo(78, 100); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.arc(64, 56, 51, 0, Math.PI * 2); x.fill(); x.stroke();
}
function carrot(x: Ctx) {
  shape(x, '#4f9a45', [[70, 44], [66, 18], [78, 30], [90, 20], [88, 33], [102, 36], [80, 50]]);
  shape(x, '#f08a2c', [[62, 42], [84, 60], [36, 92], [32, 88]]);
  x.strokeStyle = '#c9661a'; x.lineWidth = 3;
  for (const [a, b, c, d] of [[57, 54, 65, 60], [50, 68, 57, 73]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
}
function house(x: Ctx) {
  shape(x, '#e9c79a', [[38, 54], [90, 54], [90, 92], [38, 92]]);
  shape(x, '#8f5f3e', [[56, 66], [72, 66], [72, 92], [56, 92]]);
  shape(x, '#e0689f', [[28, 56], [64, 22], [100, 56]]);
}

export interface AskPicture {
  /** What it shows, null - nothing (not drawn). */
  show(kind: AskKind | null): void;
  /** Over the one who asks. */
  over(at: THREE.Vector3): void;
  readonly shown: AskKind | null;
}

export function createAskPicture(scene: THREE.Scene, scope: WorldScope): AskPicture {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null, x = canvas?.getContext?.('2d') ?? null;
  if (canvas) canvas.width = canvas.height = PX * SHARP;
  x?.scale(SHARP, SHARP);
  const map = x ? new THREE.CanvasTexture(canvas!) : null;
  if (map) map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map, color: TINT, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'vushko-ask'; sprite.visible = false; sprite.renderOrder = 1;
  sprite.scale.setScalar(PICTURE_SIZE);
  scene.add(sprite);
  scope.own(() => { sprite.removeFromParent(); map?.dispose(); material.dispose(); });
  let shown: AskKind | null = null;
  const draw = (kind: AskKind) => {
    if (!x || !map) return;
    bubble(x);
    const piece = ASK_PIECE[kind];
    if (piece) {
      const img = new Image();
      // another ask may have come while it loaded
      img.onload = () => {
        if (shown !== kind) return;
        const [l, t, s] = PART[kind] ?? [0, 0, 1], w = img.naturalWidth;
        x.drawImage(img, l * w, t * w, s * w, s * w, 22, 14, 84, 84);
        map.needsUpdate = true;
      };
      img.src = iconOf(piece);
    } else if (kind === 'carrot') carrot(x); else house(x);
    map.needsUpdate = true;
  };
  return {
    get shown() { return shown; },
    show(kind) {
      if (kind === shown) return;
      shown = kind; sprite.visible = kind !== null;
      if (kind) draw(kind);
    },
    over: (at) => { sprite.position.set(at.x, at.y + PICTURE_UP, at.z); },
  };
}
