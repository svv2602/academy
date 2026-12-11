/**
 * The babies saved (./rescued.ts, PLAY-69): one for each resident, of its land; saved as its chain ends - with the cat's
 * word while she plays, silently for a chain finished before the field; each once; the stored list mended.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, worldState } from '../../core/save';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));
const { addStrings, t } = await import('../../ui/strings');
addStrings((await import('./strings')).strings, false);
const { BABIES, createRescue, rescuedOf } = await import('./rescued');
const { HOMES } = await import('./layout');
/** The residents (./index.ts FRIENDS: their homes are theirs, ./layout.ts). */
const FRIENDS = Object.entries(HOMES).map(([id, h]) => ({ id, ...h }));

function host(done: string[]) {
  const save = defaultSave(), ws = worldState(save, 'reserve');
  const g = { save, busy: false, persist: vi.fn(), sparks: { burst: vi.fn() }, speech: { caption: vi.fn() } };
  const npcs = FRIENDS.map((def) => ({ def, pos: new THREE.Vector3(def.x, 0, def.z) }));
  const finished = (n: { def: { id: string } }) => done.includes(n.def.id);
  return { g, ws, npcs, finished };
}

describe('the babies saved', () => {
  it('one for each resident, its words in the world\'s strings', () => {
    expect(BABIES.map((b) => b.owner).sort()).toEqual(FRIENDS.map((f) => f.id).sort());
    expect(new Set(BABIES.map((b) => b.id)).size).toBe(BABIES.length);
    for (const b of BABIES) expect(t(b.line), b.line).not.toBe(b.line);
  });
  it('a chain finished before: saved at once with no word; one finished in play: saved with the word, once', () => {
    const done = ['burmylo'], h = host(done);
    const r = createRescue(h.g as never, h.ws, h.npcs as never, h.finished as never);
    expect(r.list()).toEqual(['leveret']);
    expect(h.g.save.parts).toEqual({ pen: 1 });     // the pen with the first
    expect(h.g.speech.caption).not.toHaveBeenCalled();
    done.push('kovzanchyk');
    r.update(); r.update();
    expect(r.list()).toEqual(['leveret', 'seal']);
    expect(h.g.speech.caption).toHaveBeenCalledOnce();
    expect(h.g.speech.caption.mock.calls[0][0]).toMatchObject({ speaker: '🦭' });
  });
  it('not while the game is busy (a scene, a task): it waits', () => {
    const done: string[] = [], h = host(done);
    const r = createRescue(h.g as never, h.ws, h.npcs as never, h.finished as never);
    done.push('leleka'); h.g.busy = true;
    r.update();
    expect(r.list()).toEqual([]);
    h.g.busy = false; r.update();
    expect(r.list()).toEqual(['gull']);
  });
  it('the stored list mended: strings only, each once, a later build\'s id kept', () => {
    expect(rescuedOf({ rescued: ['gull', 'gull', 3, '', 'axolotl'] as never })).toEqual(['gull', 'axolotl']);
    expect(rescuedOf({ rescued: 'gull' as never })).toEqual([]);
    expect(rescuedOf({})).toEqual([]);
  });
});
