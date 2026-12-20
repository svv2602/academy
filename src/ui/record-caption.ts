/**
 * The caption of her record before a play of motion (src/game/records.ts; not spoken - the cat's word of the start of the
 * play sounds meanwhile): a pill under the cat's bubble, as the caption of the gift of the day (./welcome.ts), for a few
 * seconds. One at a time: a new one takes the place of the old.
 */
import { CAPTION_GAP, CAPTION_TOP } from './welcome';
import { el } from './ui';

/** ms the caption stays. */
export const RECORD_CAPTION_MS = 4500;
let timer = 0;

/** Shows `text` for `ms`; null - takes it away at once. */
export function showRecordCaption(text: string | null, ms = RECORD_CAPTION_MS): void {
  let node = document.getElementById('recordCaption');
  clearTimeout(timer);
  if (text === null) { node?.classList.add('hidden'); return; }
  if (!node) {
    node = document.createElement('div');
    node.id = 'recordCaption';
    node.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);z-index:30;padding:8px 16px;border-radius:999px;'
      + 'background:rgba(255,255,255,.92);color:#5a3a7a;font:700 18px/1.25 var(--font);box-shadow:0 4px 14px rgba(0,0,0,.18);'
      + 'pointer-events:none;max-width:min(92vw,560px);text-align:center';
    document.body.appendChild(node);
  }
  node.textContent = text;
  // under the bubble, wherever it ends (its layout box: it pops in by a scale), else where the caption of the gift stands
  const b = el.bubble, up = !!b && !b.classList.contains('hidden') && b.offsetHeight > 0;
  node.style.top = up ? `${b.offsetTop + b.offsetHeight + CAPTION_GAP}px` : CAPTION_TOP;
  node.classList.remove('hidden');
  const shown = node;
  timer = window.setTimeout(() => shown.classList.add('hidden'), ms);
}

/** The caption shown now, null - none (the walkthrough reads it, ?debug). */
export function recordCaptionShown(): string | null {
  const node = document.getElementById('recordCaption');
  return node && !node.classList.contains('hidden') ? node.textContent : null;
}
