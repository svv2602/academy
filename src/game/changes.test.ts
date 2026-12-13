import { describe, expect, it } from 'vitest';
import { CHANGES, changedCount, changesOf, type Change, type ChangeRow } from './changes';
import type { Save } from '../core/save';

const ORDER = ['fairy', 'forest', 'sea', 'sweet', 'sky'];
const TODAY = '2026-12-03';
const world = (o: { flags?: Record<string, boolean>; marks?: Record<string, unknown> } = {}) => ({ quests: {}, final: false, starsTaken: [], flags: o.flags ?? {}, ...(o.marks ? { marks: o.marks } : {}) });
const saveOf = (worlds: Record<string, unknown>) => ({ worlds } as unknown as Pick<Save, 'worlds'>);

describe('what changed in the worlds (PLAY-54)', () => {
  /** A thing changed in the first world on an earlier day: the page is there, the other worlds' rows with it. */
  const BED = { fairy: world({ marks: { flowerbed: { v: '3', day: '2026-12-01' } } }) };
  const of = (w: string, tiles: Change[]) => tiles.filter((c) => c.world === w);

  it('shows nothing until she has been to a world of the list: then its page has no button', () => {
    expect(changesOf(saveOf({ sea: world() }), TODAY, ORDER)).toEqual([]);
  });

  it('shows nothing while nothing is changed, its silhouettes only (the lead\'s decision of 2026-12-04): then its page has no button', () => {
    expect(changesOf(saveOf({ fairy: world(), sweet: world(), forest: world(), sky: world() }), TODAY, ORDER)).toEqual([]);
    // a damaged mark or a flag not set is no change either
    expect(changesOf(saveOf({ fairy: world({ marks: { flowerbed: { v: '0', day: TODAY } } }), forest: world({ flags: { potion_forest: false } }) }), TODAY, ORDER)).toEqual([]);
  });

  it('once one thing is changed: the things of the worlds she has been to a silhouette each until their marks are kept', () => {
    const tiles = changesOf(saveOf({ ...BED, sweet: world() }), TODAY, ORDER);
    expect(tiles).toEqual([
      { world: 'fairy', key: 'flowerbed', icon: '🌸', caption: 'chg_flowerbed', art: 'book-chg-flowerbed', n: 1, got: true, day: '2026-12-01', fresh: false },
      { world: 'fairy', key: 'drawing', icon: '🖼️', caption: 'chg_drawing_found', art: 'book-chg-drawing_found', n: 0, got: false, day: null, fresh: false },
      { world: 'fairy', key: 'ribbon', icon: '🎀', caption: 'chg_ribbon_mushrooms', art: 'book-chg-ribbon_mushrooms', n: 0, got: false, day: null, fresh: false },
      { world: 'fairy', key: 'niche', icon: '🗝️', caption: 'chg_niche_half', art: 'book-chg-niche_half', n: 0, got: false, day: null, fresh: false },
      { world: 'fairy', key: 'firefly', icon: '💫', caption: 'chg_firefly_got', art: 'book-chg-firefly_got', n: 0, got: false, day: null, fresh: false },
      { world: 'fairy', key: 'stones', icon: '🎵', caption: 'chg_stones_sung', art: 'book-chg-stones_sung', n: 0, got: false, day: null, fresh: false },
      { world: 'fairy', key: 'caterpillar', icon: '🐛', caption: 'chg_caterpillar_pond', art: 'book-chg-caterpillar_pond', n: 0, got: false, day: null, fresh: false },
      { world: 'fairy', key: 'crown', icon: '👑', caption: 'chg_crown_stump', art: 'book-chg-crown_stump', n: 0, got: false, day: null, fresh: false },
      { world: 'fairy', key: 'castle_door', icon: '🚪', caption: 'chg_castle_door_open', art: 'book-chg-castle_door_open', n: 0, got: false, day: null, fresh: false },
      { world: 'sweet', key: 'sign', icon: '⭐', caption: 'chg_sign_star', art: 'book-chg-sign_star', n: 0, got: false, day: null, fresh: false },
      { world: 'sweet', key: 'scales', icon: '⚖️', caption: 'chg_scales', art: 'book-chg-scales', n: 0, got: false, day: null, fresh: false },
      { world: 'sweet', key: 'dance', icon: '🧸', caption: 'chg_dance', art: 'book-chg-dance', n: 0, got: false, day: null, fresh: false },
      { world: 'sweet', key: 'hide', icon: '🙈', caption: 'chg_hide_played', art: 'book-chg-hide_played', n: 0, got: false, day: null, fresh: false },
      { world: 'sweet', key: 'fence', icon: '🍪', caption: 'chg_fence', art: 'book-chg-fence', n: 0, got: false, day: null, fresh: false },
      { world: 'sweet', key: 'figure', icon: '🧩', caption: 'chg_figure_matched', art: 'book-chg-figure_matched', n: 0, got: false, day: null, fresh: false },
      { world: 'sweet', key: 'wings', icon: '🍯', caption: 'chg_wings_caramel', art: 'book-chg-wings_caramel', n: 0, got: false, day: null, fresh: false },
    ]);
    expect(changedCount(tiles)).toBe(1);
  });

  it('a mark kept: its look by its value, new on its day only', () => {
    const marks = { sign: { v: 'heart', day: TODAY } };
    expect(changesOf(saveOf({ sweet: world({ marks }) }), TODAY, ORDER)[0]).toMatchObject({ icon: '❤️', caption: 'chg_sign_heart', got: true, n: 1, day: TODAY, fresh: true });
    expect(changesOf(saveOf({ sweet: world({ marks }) }), '2026-12-04', ORDER)[0]).toMatchObject({ got: true, fresh: false });
  });

  it('a value not in the list, a damaged mark, a mark of no row: a silhouette, never a raw key', () => {
    for (const sign of [{ v: 'moon', day: TODAY }, { v: '', day: TODAY }, 'star', { v: 'star' }]) {
      const tiles = changesOf(saveOf({ ...BED, sweet: world({ marks: { sign, swing: { v: 'up', day: TODAY } } }) }), TODAY, ORDER);
      expect(of('sweet', tiles).filter((c) => c.key === 'sign'), JSON.stringify(sign)).toEqual([expect.objectContaining({ key: 'sign', got: false, icon: '⭐' })]);
    }
  });

  it('a row of any value: the scales as she balanced them last, whatever the way', () => {
    for (const v of ['6:4+2', '6:3+3', '7:4+3']) {
      const tile = changesOf(saveOf({ sweet: world({ marks: { scales: { v, day: TODAY } } }) }), TODAY, ORDER).find((c) => c.key === 'scales');
      expect(tile, v).toMatchObject({ icon: '⚖️', caption: 'chg_scales', got: true, n: 1, fresh: true });
    }
    // a damaged one is still none
    expect(changesOf(saveOf({ ...BED, sweet: world({ marks: { scales: { v: '', day: TODAY } } }) }), TODAY, ORDER).find((c) => c.key === 'scales')).toMatchObject({ got: false });
  });

  it('the flower bed at the gazebo: shown with 1 to 9 flowers, any other number is damaged', () => {
    const bed = (v: string) => changesOf(saveOf({ fairy: world({ marks: { flowerbed: { v, day: TODAY } } }), sweet: world({ marks: { sign: { v: 'star', day: TODAY } } }) }), TODAY, ORDER)[0];
    for (const v of ['1', '5', '9']) expect(bed(v), v).toMatchObject({ key: 'flowerbed', icon: '🌸', caption: 'chg_flowerbed', got: true, n: 1, fresh: true });
    for (const v of ['0', '10', '4.5', 'many', '']) expect(bed(v), v).toMatchObject({ key: 'flowerbed', got: false });
  });

  it('the singing stones of the glade: all three sung once - their tile; any other value is no change', () => {
    const tile = (v: string) => of('fairy', changesOf(saveOf({ fairy: world({ marks: { stones: { v, day: TODAY } } }) }), TODAY, ORDER)).find((c) => c.key === 'stones');
    expect(tile('sung')).toMatchObject({ icon: '🎵', caption: 'chg_stones_sung', got: true, n: 1, fresh: true });
    expect(tile('half')).toBeUndefined();
  });

  it('the drawing of the fairies: found, then its tree; a tap on its tile opens the drawing, a silhouette opens nothing', () => {
    const tile = (v: string) => of('fairy', changesOf(saveOf({ fairy: world({ marks: { drawing: { v, day: TODAY } } }) }), TODAY, ORDER)).find((c) => c.key === 'drawing');
    expect(tile('found')).toMatchObject({ icon: '🖼️', caption: 'chg_drawing_found', got: true, view: 'drawing' });
    expect(tile('tree')).toMatchObject({ icon: '🌳', caption: 'chg_drawing_tree', got: true, view: 'drawing' });
    expect(of('fairy', changesOf(saveOf(BED), TODAY, ORDER)).find((c) => c.key === 'drawing')).not.toHaveProperty('view');
  });

  it('Zheleyka\'s dance: any order of the three tiles, each once; another value is damaged', () => {
    const tile = (v: string) => of('sweet', changesOf(saveOf({ ...BED, sweet: world({ marks: { dance: { v, day: TODAY } } }) }), TODAY, ORDER)).find((c) => c.key === 'dance');
    for (const v of ['1-2-3', '3-1-2', '2-3-1']) expect(tile(v), v).toMatchObject({ icon: '🧸', caption: 'chg_dance', got: true, fresh: true });
    for (const v of ['1-1-2', '1-2', '4-1-2', '']) expect(tile(v), v).toMatchObject({ got: false });
  });

  it('the letters of the sky: one tile counting the islands they were delivered to', () => {
    // the sky's other rows (the ledge by the pier) stand by as silhouettes
    expect(of('sky', changesOf(saveOf({ ...BED, sky: world() }), TODAY, ORDER)).filter((c) => c.key === 'letter_')).toEqual([{ world: 'sky', key: 'letter_', icon: '✉️', caption: 'chg_letter_delivered', art: 'book-chg-letter_delivered', n: 0, got: false, day: null, fresh: false }]);
    const marks = { letter_mills: { v: 'delivered', day: '2026-12-02' }, letter_pier: { v: 'delivered', day: TODAY } };
    expect(changesOf(saveOf({ sky: world({ marks }) }), TODAY, ORDER).find((c) => c.key === 'letter_')).toMatchObject({ n: 2, got: true, day: TODAY, fresh: true });
  });

  it('the burrow lit before its mark was kept: known by the place of the forest\'s potion taken, with no day', () => {
    const before = changesOf(saveOf({ forest: world({ flags: { potion_forest: true } }) }), TODAY, ORDER);
    // the forest's other rows (the owlet's hide-and-seek) stand by as silhouettes
    expect(before.filter((c) => c.key === 'burrow')).toEqual([{ world: 'forest', key: 'burrow', icon: '🏮', caption: 'chg_burrow_lit', art: 'book-chg-burrow_lit', n: 1, got: true, day: null, fresh: false }]);
    // its mark, once kept, is what counts; the place not taken and no mark - a silhouette
    const lit = changesOf(saveOf({ forest: world({ flags: { potion_forest: true }, marks: { burrow: { v: 'lit', day: TODAY } } }) }), TODAY, ORDER);
    expect(lit[0]).toMatchObject({ got: true, day: TODAY, fresh: true });
    expect(of('forest', changesOf(saveOf({ ...BED, forest: world({ flags: { potion_forest: false } }) }), TODAY, ORDER))[0]).toMatchObject({ got: false, day: null });
  });

  it('orders the tiles by the worlds of the shelf, inside a world by the list', () => {
    const list: ChangeRow[] = [
      { world: 'sweet', key: 'b', looks: { x: { icon: 'B', caption: 'chg_count' } } },
      { world: 'forest', key: 'c', looks: { x: { icon: 'C', caption: 'chg_count' } } },
      { world: 'sweet', key: 'a', looks: { x: { icon: 'A', caption: 'chg_count' } } },
    ];
    const tiles = changesOf(saveOf({ sweet: world({ marks: { a: { v: 'x', day: TODAY } } }), forest: world() }), TODAY, ORDER, list);
    expect(tiles.map((c) => c.icon)).toEqual(['C', 'B', 'A']);
  });

  it('a prefix row: one tile counting its marks, the latest one\'s look and day', () => {
    const list: ChangeRow[] = [{ world: 'sky', key: 'letter_', prefix: true, looks: { given: { icon: '✉️', caption: 'chg_count' } } }];
    expect(changesOf(saveOf({ sky: world() }), TODAY, ORDER, list)).toEqual([]);
    const marks = { letter_mill: { v: 'given', day: '2026-12-01' }, letter_tower: { v: 'given', day: '2026-12-02' }, letter_x: { v: 'lost', day: TODAY }, letter_: { v: 'given', day: TODAY } };
    const tiles = changesOf(saveOf({ sky: world({ marks }) }), TODAY, ORDER, list);
    expect(tiles[0]).toMatchObject({ n: 2, got: true, day: '2026-12-02', fresh: false });
    expect(changedCount(tiles)).toBe(2);
  });

  it('the Great Tree in bloom (WORLD-06): its tile after the worlds\' - the hub is on no place of the shelf; a silhouette until the chapter', () => {
    const sil = changesOf(saveOf({ ...BED, hub: world({ flags: { toured: true } }) }), TODAY, ORDER);
    expect(sil.at(-1)).toEqual({ world: 'hub', key: 'tree', icon: '🌸', caption: 'chg_tree_bloomed', art: 'book-chg-tree_bloomed', n: 0, got: false, day: null, fresh: false });
    const got = changesOf(saveOf({ sea: world(), hub: world({ marks: { tree: { v: 'bloomed', day: TODAY } } }) }), TODAY, ORDER);
    expect(got.map((c) => `${c.world}/${c.key}`)).toEqual(['sea/echo', 'sea/voyage', 'sea/wings', 'hub/tree']);
    expect(got[3]).toMatchObject({ got: true, n: 1, fresh: true });
  });

  it('reads the save without changing it', () => {
    const save = saveOf({ sweet: world({ marks: { sign: { v: 'star', day: TODAY } } }) });
    const was = JSON.stringify(save);
    changesOf(save, TODAY, ORDER);
    expect(JSON.stringify(save)).toBe(was);
  });
});

// Every mark the game keeps has its row: a mark with none would never be on the page. The keys: the constants
// `<NAME>_MARK = '<key>'` and the keys written in a call of setMark, in every file of src but the tests; in a world's
// folder (src/worlds/<id>/) its row is of that world.
const sources = import.meta.glob<string>(['/src/**/*.ts', '!/src/**/*.test.ts'], { eager: true, query: '?raw', import: 'default' });
const worldDirs = Object.keys(import.meta.glob('/src/worlds/*/index.ts')).map((p) => p.split('/')[3]);

describe('the list of the things that changed', () => {
  const keys = Object.entries(sources).flatMap(([path, src]) => {
    const world = /^\/src\/worlds\/([^/]+)\//.exec(path)?.[1] ?? null;
    // and a function of a mark's key from its start, `<name>Mark = (…) => `<start>${…}`` (the letters' `letter_<island>`)
    const found = [...src.matchAll(/\b\w+_MARK = '(\w+)'/g), ...src.matchAll(/\bsetMark\([^,()]+,\s*'(\w+)'/g),
      ...src.matchAll(/\b\w+Mark = \([^)]*\)(?::[^=]+)? => `(\w+)\$\{/g)].map((m) => m[1]);
    return found.map((key) => ({ path, world, key }));
  });

  it('finds the marks of the game: the sign, the scales and the hide-and-seek of the Sweet Land, the letters of the sky, the burrow of the forest among them', () => {
    expect(keys).toContainEqual({ path: '/src/worlds/sweet/sign.ts', world: 'sweet', key: 'sign' });
    expect(keys).toContainEqual({ path: '/src/worlds/sweet/scales-free.ts', world: 'sweet', key: 'scales' });
    expect(keys).toContainEqual({ path: '/src/worlds/sky/letter-rule.ts', world: 'sky', key: 'letter_' });
    expect(keys).toContainEqual({ path: '/src/worlds/forest/burrow.ts', world: 'forest', key: 'burrow' });
    expect(keys).toContainEqual({ path: '/src/worlds/sweet/hide-play.ts', world: 'sweet', key: 'hide' });
    expect(keys).toContainEqual({ path: '/src/worlds/sea/echo-call-play.ts', world: 'sea', key: 'echo' });
    expect(keys).toContainEqual({ path: '/src/worlds/sea/voyage.ts', world: 'sea', key: 'voyage' });
  });

  it('the sea: Bulk\'s call answered is a tile (PLAY-59), its silhouette until then', () => {
    const tiles = changesOf(saveOf({ fairy: world({ marks: { flowerbed: { v: '3', day: TODAY } } }), sea: world() }), TODAY, ORDER);
    expect(tiles.find((t) => t.world === 'sea')).toEqual({ world: 'sea', key: 'echo', icon: '🎵', caption: 'chg_echo_played', art: 'book-chg-echo_played', n: 0, got: false, day: null, fresh: false });
    const won = changesOf(saveOf({ sea: world({ marks: { echo: { v: 'played', day: TODAY } } }) }), TODAY, ORDER);
    expect(won[0]).toMatchObject({ world: 'sea', key: 'echo', got: true, n: 1, fresh: true });
  });

  it('has a row for every mark the game keeps, of the world whose folder keeps it', () => {
    const missing = keys.filter(({ world, key }) => !CHANGES.some((r) => (r.prefix ? key.startsWith(r.key) : key === r.key) && (world === null || r.world === world)));
    expect(missing.map(({ path, key }) => `${path}: the mark "${key}" has no row in CHANGES (src/game/changes.ts)`)).toEqual([]);
  });

  it('its rows are of the worlds of the registry, each with a look, no two of one mark', () => {
    for (const r of CHANGES) {
      expect(worldDirs, r.key).toContain(r.world);
      expect(Object.keys(r.looks).length, r.key).toBeGreaterThan(0);
      if (r.flag) expect(Object.keys(r.looks), r.key).toContain(r.flag.v);
    }
    const ids = CHANGES.map((r) => `${r.world}/${r.key}`);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
