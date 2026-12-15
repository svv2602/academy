import * as THREE from 'three';
import { canvasFont, labelTexture } from '../core/canvas-text';

/**
 * The number of stars a coloured star gives, written over it (A5a: «число награды над звездой»): one small sprite a star, its
 * texture made once for each number and colour, drawn through the game's canvas text (src/core/canvas-text.ts) with a star
 * drawn as a shape, not a sign of the font. None where there is no canvas to draw it on (the tests of the game's logic).
 */
const textures = new Map<string, THREE.Texture | null>();

function textureOf(n: number, colour: string): THREE.Texture | null {
  const key = `${n}${colour}`;
  if (textures.has(key)) return textures.get(key)!;
  const tex = labelTexture(128, 64, canvasFont(800, 44), String(n), (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 8; c.strokeStyle = 'rgba(40,30,80,.85)'; c.strokeText(`${n}`, 46, 34);
    c.fillStyle = '#fff'; c.fillText(`${n}`, 46, 34);
    // the star: five points, drawn
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 7 : 17, a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(100 + Math.cos(a) * r, 33 + Math.sin(a) * r);
    }
    c.closePath(); c.fillStyle = colour; c.lineWidth = 4; c.strokeStyle = 'rgba(40,30,80,.85)'; c.stroke(); c.fill();
  });
  textures.set(key, tex);
  return tex;
}

/** A sprite with `n` and a star of `colour`, or null with no canvas. */
export function starLabel(n: number, colour: string): THREE.Sprite | null {
  const map = textureOf(n, colour);
  if (!map) return null;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false }));
  sprite.scale.set(1.3, 0.65, 1);
  sprite.renderOrder = 5;
  sprite.name = 'star-label';
  return sprite;
}
