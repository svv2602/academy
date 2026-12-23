// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PET_HOME_MS, hidePetHome, petHomeAt, showPetHome } from './pet-home';

const button = () => document.getElementById('petHome')!;
const shown = () => !!button() && !button().classList.contains('hidden');

describe('«Додому» over a tapped pet', () => {
  beforeEach(() => { vi.useFakeTimers(); hidePetHome(); });

  it('shows over the pet; pressed, it sends the pet home once and is gone', () => {
    const go = vi.fn();
    showPetHome({ x: 0, y: 0 }, go);
    expect(shown()).toBe(true);
    expect(button().textContent).toContain('Додому');
    button().click();
    expect(go).toHaveBeenCalledTimes(1);
    expect(shown()).toBe(false);
  });

  it('goes by itself, and at a touch anywhere else - never at the touch on itself', () => {
    showPetHome({ x: 0, y: 0 }, () => {});
    button().dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(shown()).toBe(true);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(shown()).toBe(false);
    showPetHome({ x: 0, y: 0 }, () => {});
    vi.advanceTimersByTime(PET_HOME_MS);
    expect(shown()).toBe(false);
  });

  it('stays in the window and off the buttons of the right side, on a phone sideways and upright', () => {
    for (const [w, h] of [[832, 384], [390, 844], [1280, 720]]) for (const x of [-50, w / 2, w + 50]) for (const y of [-50, h / 2, h + 50]) for (const act of [null, w - 330]) {
      const p = petHomeAt(x, y, 150, 52, { w, h }, act);
      expect(p.left).toBeGreaterThanOrEqual(12);
      expect(p.top).toBeGreaterThanOrEqual(70);
      if (h > w) { expect(p.left + 150).toBeLessThanOrEqual(w - 12); expect(p.top + 52).toBeLessThanOrEqual(h - 340); }
      else expect(p.left + 150).toBeLessThanOrEqual(act === null ? w - 130 : act - 12);
    }
    // with no action button it stands right over the pet by her side, not over her
    expect(petHomeAt(480, 260, 132, 52, { w: 832, h: 384 }).left).toBe(414);
  });
});
