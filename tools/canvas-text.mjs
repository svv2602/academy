// The labels a world draws on a canvas - numbers on stones, glades, a lock, steps, clouds and weights, an example on a
// card, the count of the butterflies - in the game's own font (src/core/canvas-text.ts, customer 2026-12-02: Nunito).
// A canvas does not follow the style sheet, so neither the check of the screens' font (tools/shot.mjs, "font of the
// game") nor E2E_FONT reaches it: this one asks the page itself, with ?debug, at the end of a walkthrough of a world
// (before its reload: the count is the page's since it loaded).
//   - every label drawn in a fallback (the font not there yet) was drawn again in the font;
//   - a canvas of the page really draws Nunito: the digits are another width in it than in plain sans-serif - a name
//     the page has no face for would be drawn in the fallback, and document.fonts.check would still say yes.
// Offline the font comes from the service worker's cache: a font it does not hold fails the second point.

/** Reads the page; pushes what is wrong to `errors` and prints one line. */
export async function checkCanvasText(g, errors, where) {
  const r = await g(async () => {
    const count = window.__game?.canvasText;
    if (!count) return null;
    const font = (w) => `700 72px ${w}`, digits = '0123456789';
    const faces = await document.fonts.load(font('"Nunito"'), digits).catch(() => []);
    await new Promise((ok) => setTimeout(ok, 0));     // a label waiting for the font draws again in the same turn
    const x = document.createElement('canvas').getContext('2d');
    const width = (f) => { x.font = f; return x.measureText(digits).width; };
    return { ...count, faces: faces.length, nunito: width(font('"Nunito", system-ui, sans-serif')), plain: width(font('sans-serif')) };
  });
  if (!r) { errors.push(`canvas text: ${where}: __game.canvasText is not there`); return; }
  const left = r.fallback - r.redrawn;
  if (left > 0) errors.push(`canvas text: ${where}: ${left} of ${r.drawn} label(s) drawn in a fallback and never drawn again in Nunito`);
  const same = !r.faces || Math.abs(r.nunito - r.plain) < 1;
  if (same) errors.push(`canvas text: ${where}: a canvas does not draw Nunito (${r.faces} face(s) loaded; the digits ${r.nunito.toFixed(1)} px, in sans-serif ${r.plain.toFixed(1)} px)`);
  if (!left && !same) {
    console.log(`canvas text: ${where}: ${r.drawn} label(s) drawn, all in Nunito${r.fallback ? ` (${r.fallback} first in a fallback, drawn again)` : ''}; `
      + `the digits ${r.nunito.toFixed(1)} px in Nunito, ${r.plain.toFixed(1)} px in sans-serif`);
  }
}
