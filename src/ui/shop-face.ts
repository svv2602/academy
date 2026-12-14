/**
 * The tab of the dressing table in the shop screen (./shop.ts; the customer 2026-12-10: «духи…, пудру, румяна», «добавь
 * еще тени, помада»): the colours of the lips, the eyelids and the cheeks, the powder, the perfumes and «Умитися». All
 * free, nothing to earn, no word of how she looks. The make-up is saved until she washes (../game/wardrobe.ts); a
 * perfume is not (../game/perfume.ts).
 */
import type { Save } from '../core/save';
import { SCENT_IDS, dab, scentNow, spray, type ScentId } from '../game/perfume';
import { FACE_SLOTS, MAKEUP, faceOf, setFace, washFace, type FaceSlot } from '../game/wardrobe';
import { signHtml } from './icons';
import { t, type Key } from './strings';

const SIGN: Readonly<Record<FaceSlot | 'powder', string>> = { lips: '💄', shadow: '👁️', blush: '🌸', powder: '✨' };
const SCENT_SIGN: Readonly<Record<ScentId, string>> = { rose: '🌹', berry: '🫐', sea: '🐚', candy: '🍬' };

/** What she just did: the shot follows it (the face close, or all of her for a perfume) and the cat may tell of it. */
export type FaceDid = 'face' | 'wash' | ScentId;

export interface FaceTab {
  save: Save;
  button(cls: string, html: string, on: () => void): HTMLButtonElement;
  /** Stores and paints after a choice, and draws the tab anew. */
  did(what: FaceDid): void;
}

export function renderFaceTab(items: HTMLElement, act: HTMLElement, { save, button, did }: FaceTab): void {
  const on = faceOf(save);
  const named = (b: HTMLButtonElement, key: Key) => { b.title = t(key); b.setAttribute('aria-label', t(key)); return b; };
  const sign = (slot: FaceSlot) => `<span class="face-sign">${signHtml(`face-${slot}`, SIGN[slot])}</span>`;
  for (const slot of FACE_SLOTS) {
    const row = document.createElement('div');
    row.className = 'swatches face-row';
    row.innerHTML = sign(slot);
    for (const [n, colour] of MAKEUP[slot].entries()) {
      // a tap on the colour she wears takes it off
      const b = named(button(on[slot] === colour ? 'sel' : '', '', () => { setFace(save, slot, on[slot] === colour ? null : colour); did('face'); }), `shop_${slot}`);
      b.style.background = colour;
      b.dataset.face = slot; b.dataset.n = String(n);
      row.appendChild(b);
    }
    items.appendChild(row);
  }
  const row = document.createElement('div');
  row.className = 'tiles';
  const tile = (icon: string, sel: boolean, key: Key, tap: () => void) => {
    const b = named(button('tile' + (sel ? ' sel' : ''), `<span class="ic">${icon}</span>`, tap), key);
    row.appendChild(b);
    return b;
  };
  tile(signHtml('face-powder', SIGN.powder), on.powder, 'shop_powder', () => { setFace(save, 'powder', !on.powder); if (!on.powder) dab(); did('face'); }).dataset.face = 'powder';
  for (const id of SCENT_IDS) {
    tile(signHtml(`scent-${id}`, SCENT_SIGN[id]), scentNow() === id, `shop_scent_${id}`, () => { spray(id); did(id); }).dataset.scent = id;
  }
  items.appendChild(row);
  if (!on.powder && !FACE_SLOTS.some((slot) => on[slot])) return;
  const wash = button('big small', t('shop_wash'), () => { if (washFace(save)) did('wash'); });
  wash.id = 'shopWash';
  act.appendChild(wash);
}
