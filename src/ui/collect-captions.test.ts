/**
 * The book's tab of the finds names every set of the world played (src/ui/book.ts `renderCollect`: `collect_<kind>`):
 * every set of every world, the hub's too, has its caption in the shared table, in both languages. The hub's feather
 * (treefeather) had none from 2026-11-20: the book opened in the hub failed to draw (no caption, `fill` of undefined).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { setKindsOf, type CollectKinds } from '../game/collections';
import { HUB_COLLECT } from '../worlds/hub/feathers';
import { COLLECT as FAIRY } from '../worlds/fairy/collect';
import { COLLECT as FOREST } from '../worlds/forest/collect';
import { COLLECT as SEA } from '../worlds/sea/collect';
import { COLLECT as SWEET } from '../worlds/sweet/collect';
import { COLLECT as SKY } from '../worlds/sky/collect';
import { setLang, t, type Key } from './strings';

const WORLDS: Readonly<Record<string, CollectKinds>> = { hub: HUB_COLLECT, fairy: FAIRY, forest: FOREST, sea: SEA, sweet: SWEET, sky: SKY };

afterEach(() => setLang('uk'));

describe('the captions of the finds in the book', () => {
  for (const lang of ['uk', 'ru'] as const) {
    it(`every set of every world, the hub's too, has its caption (${lang})`, () => {
      setLang(lang);
      const none: string[] = [];
      for (const [world, def] of Object.entries(WORLDS)) for (const k of setKindsOf(def)) {
        let text = '';
        try { text = t(`collect_${k}` as Key); } catch { text = ''; }
        if (!text?.trim()) none.push(`${world}: collect_${k}`);
      }
      expect(none).toEqual([]);
    });
  }

  it("the hub's feather is a set, named «Пірʼя Древа» / «Перья Древа»", () => {
    expect(setKindsOf(HUB_COLLECT)).toEqual(['treefeather']);
    expect(t('collect_treefeather' as Key)).toBe('Пірʼя Древа');
    setLang('ru');
    expect(t('collect_treefeather' as Key)).toBe('Перья Древа');
  });
});
