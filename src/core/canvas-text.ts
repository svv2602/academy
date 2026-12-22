/**
 * Text drawn on a canvas in the world - the numbers on stones, glades, a lock, steps, clouds and weights, an example
 * on a card, the count of the butterflies - in the game's own font (customer 2026-12-02: «2. Nunito»; src/style.css).
 *
 * A canvas does not follow the style sheet: it draws with the font its context names, and only if that font is loaded
 * at the moment of drawing - otherwise with a fallback, and the texture keeps the fallback for good. Every text of
 * the world is drawn long after the start screen, whose own text waits for the font (font-display: block), so the
 * font is there nearly always; where it is not (the file late or failed), the label is drawn at once in the fallback
 * and drawn again, once, when the font comes - no wait before a frame.
 *
 * Every canvas text of the game goes through here (src/core/canvas-text.test.ts holds it so); only the sign of a
 * world on the hub's arch is an emoji (src/worlds/hub/arch-look.ts) and stays with the emoji font of the device.
 */
import * as THREE from 'three';

/** The family the game declares in src/style.css (@font-face) - the test holds the two to one name. */
export const FAMILY = 'Nunito';
/** What a canvas may draw: digits, the signs of an example and of a comparison (src/core/font.test.ts holds them to the font). */
export const CANVAS_SIGNS = '0123456789+−=?<> ';

/** The canvas font of a weight and size: the game's family first, the device's after it. */
export const canvasFont = (weight: number, px: number) => `${weight} ${px}px "${FAMILY}", system-ui, sans-serif`;

/** What the walkthrough reads (with ?debug, `__game.canvasText`): labels drawn, of them in a fallback, of those drawn again. */
export const canvasText = { drawn: 0, fallback: 0, redrawn: 0 };

/** The document's font set, or null with no document (a unit test of a world without one). */
const fontSet = (): FontFaceSet | null => (typeof document !== 'undefined' && document.fonts) || null;

/**
 * Draws a label onto its canvas and gives its texture: `draw` paints the whole canvas with `font` (it is called again
 * if the font was not there the first time). Null where there is no canvas (a unit test).
 */
export function labelTexture(w: number, h: number, font: string, text: string, draw: (x: CanvasRenderingContext2D) => void): THREE.Texture | null {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const x = c?.getContext?.('2d');
  if (!c || !x) return null;
  c.width = w; c.height = h;
  const paint = () => { x.clearRect(0, 0, w, h); x.font = font; draw(x); };
  paint();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  canvasText.drawn++;
  const fonts = fontSet();
  if (fonts && !fonts.check(font, text)) {
    canvasText.fallback++;
    let gone = false;
    t.addEventListener('dispose', () => { gone = true; });
    fonts.load(font, text).then((faces) => {
      if (gone || !faces.length) return;
      paint(); t.needsUpdate = true; canvasText.redrawn++;
    }, () => {});
  }
  return t;
}

/**
 * The tint of a label's sprite: a cream under the bloom's threshold. The light cards of these textures (#fff8e8, #ffffff) are
 * above it as they are, and at the top quality the bloom washed the digit out (1.3 : 1 against its card, measured 2026-12-22).
 */
export const LABEL_TINT = '#f4efe4';

/**
 * The material of a sprite that shows a label of a light card (`map`): tinted under the bloom's threshold, drawn as it is
 * (no tone curve, no haze). Without a canvas (`map` null, a unit test) the sprite takes `plain`.
 */
export function labelSpriteMaterial(map: THREE.Texture | null, plain: THREE.ColorRepresentation = '#fff8e8'): THREE.SpriteMaterial {
  return new THREE.SpriteMaterial({ map: map ?? undefined, color: map ? LABEL_TINT : plain, depthTest: false, toneMapped: false, fog: false });
}

/** A number on a round light card (stones, glades, a lock, steps, clouds, the probe world's tally). */
export function numberTexture(n: number): THREE.Texture | null {
  const font = canvasFont(700, 72), text = String(n);
  return labelTexture(128, 128, font, text, (x) => {
    x.fillStyle = '#fff8e8'; x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#5a3b8c'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 64, 70);
  });
}

/** The numbers of a row on round light cards side by side, one texture (card `i` is the `i`-th `1/n` of its width): one mesh draws them all. */
export function numbersTexture(ns: readonly number[]): THREE.Texture | null {
  const font = canvasFont(700, 72), text = ns.join(' ');
  return labelTexture(128 * ns.length, 128, font, text, (x) => {
    ns.forEach((n, i) => {
      x.fillStyle = '#fff8e8'; x.beginPath(); x.arc(64 + 128 * i, 64, 56, 0, Math.PI * 2); x.fill();
      x.lineWidth = 7; x.strokeStyle = '#c99a5b'; x.stroke();   // an edge, so that the card does not melt into a pale sky
      x.fillStyle = '#4a2c7a'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(n), 64 + 128 * i, 70);
    });
  });
}

/** An example ("8 + 5", "13 − ? = 6") on a wide white card, its text in `colour` (the clock, the cloud bridge). */
export function exampleTexture(text: string, colour: string): THREE.Texture | null {
  const font = canvasFont(700, 68);
  return labelTexture(256, 112, font, text, (x) => {
    x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(4, 4, 248, 104, 40); x.fill();
    x.fillStyle = colour; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 128, 62);
  });
}
