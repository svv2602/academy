// @vitest-environment happy-dom
// The drawing shown large (./drawing-view.ts, PLAY-50): a tap begun on it closes it; the click of the tap that opened it
// does not (on a slow phone it comes a frame later, onto the drawing just shown - the gate of c0c27e30, CI 47268263001).
import { describe, expect, it, vi } from 'vitest';
import { drawingView, showDrawing } from './drawing-view';

const view = () => document.getElementById('drawingView')!;
const press = () => view().dispatchEvent(new Event('pointerdown'));

describe('the drawing shown large', () => {
  it('stays open under the click of the tap that opened it; a tap begun on it closes it, once', () => {
    const closed = vi.fn();
    showDrawing(closed);
    expect(drawingView.open).toBe(true);
    // the opening tap's click, with no press on the drawing since it was shown
    view().click();
    expect(drawingView.open).toBe(true);
    expect(closed).not.toHaveBeenCalled();
    press(); view().click();
    expect(drawingView.open).toBe(false);
    expect(view().className).toBe('hidden');
    expect(closed).toHaveBeenCalledTimes(1);
    // nothing of it is left listening: a later tap on the hidden view closes nothing again
    press(); view().click();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('opened again: the press of the last showing does not count, each showing closes once', () => {
    const a = vi.fn(), b = vi.fn();
    showDrawing(a); press(); view().click();
    showDrawing(b);
    view().click();
    expect(drawingView.open).toBe(true);
    press(); view().click();
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1]);
  });
});
