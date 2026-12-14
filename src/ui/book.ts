/**
 * The profile in the book of treasures (PLAY-07, the choice of a pet PLAY-09): the heroine close up on the free side of
 * the screen (R58, the same close-up as the shop's), the card with tabs by pictures - the magic shelf (R15, R59: five
 * places, one per world, which are also the "open lands"; no map), the secrets of the world played (R12), the pets with
 * their choice (R20), the collections of the world played (PLAY-25) and the achievements (R13). What is not found yet
 * is a silhouette (R14).
 *
 * Everything is read from the save and from the world being played at every opening: the game `g` is the one the
 * achievements are bound to (src/ui/achieve.ts), its `g.world` and `g.ws` are never kept here (the rule of the lead and
 * of P3). The shelf reads `save.worlds[<id>]` - the artifact restored (`final`) and the chains finished - and stores
 * nothing of its own (R16): a home of the worlds (PLAY-13) can show the same list.
 */
import { iconHtml, signHtml } from './icons';
import type { Save, WorldState } from '../core/save';
import { findIcon } from './finds';
import { ACHIEVEMENTS } from '../game/achievements';
import { artifactBack, knownWorlds, type ArtifactWorld } from '../game/artifacts';
import { exploreOf, fullyExplored, gatesArch } from '../game/explore';
import { exploreDots } from './explore';
import type { WorldEntry } from '../game/context';
import { PETS, choosePet, foundPets } from '../game/pets';
import { COLLECT_KINDS, foundOf, gotFlag, isHigh, isSpecial, itemsOf, piecesOf, pictureDone, pictureSet, setCells, setDone, setKindsOf, type CollectKind } from '../game/collections';
import { inStash } from '../game/stash';
import { achGame } from './achieve';
import { kindsOfRecipe, makesOf, shownRecipes, wasBrewed } from '../game/cauldron';
import { wishedPotions } from '../game/potion-wish';
import { promises } from '../game/potion-ask';
import { SUPPLY_LOOK } from './supplies';
import { showPicture } from './picture';
import { showArt, showDrawing, swapArt } from './drawing-view';
import { achArt, artNow, artOf, artThere, cardArt, putArt } from './book-art';
import { heroCloseup } from './shop';
import { say } from '../core/audio';
import { t, tf, voiceText, type Key, type SpokenKey } from './strings';
import { pipOpen, renderMap, renderNotes, renderWords, wordbookState, wordbookView, wordsLeft, wordsOpened } from './wordbook';
import { changedCount, changesOf, type Change } from '../game/changes';
import { chooseSatchel, hasSatchel, satchelFindOf, satchelKinds, satchelWorn, wearSatchelNow } from '../game/satchel';
import { dayKey } from '../game/playtime';
import { createRng } from '../core/rng';
import { riddleExample } from '../game/tasks/riddle';
import { isFixedTale, type Tale } from '../s3/riddle-tales';
import { ALL_TALES } from '../s3/resident-tales';
import { forgetSchoolPick, renderSchool, schoolShown } from './book-school';
import { forgetYearPick, renderYear } from './book-year';
import { forgetReservePick, renderReserve } from './book-reserve';
import { reserveCardsOf, reserveCardsShown } from '../game/reserve-cards';
import { customsOpen, yearShown } from '../game/year-map';
import { bookNewState, firstOf, freshOf, markSeen, onPage, takeIn, type BookThing, type BookTab } from './book-new';

const $ = (id: string) => document.getElementById(id) as HTMLElement;

/**
 * A place of the shelf: the world whose artifact stands there (null: the world is not made yet), its picture, the name
 * of the artifact, the word of its parts (R41: only where the world's design names them) and the caption of its
 * silhouette.
 */
export interface ShelfPlace { world: string | null; icon: string; art: Key; parts: Key | null; wait: Key }
export const SHELF: readonly ShelfPlace[] = [
  { world: 'fairy', icon: '💎', art: 'art_1', parts: 'parts_1', wait: 'shelf_wait_1' },
  { world: null, icon: '💚', art: 'art_2', parts: null, wait: 'shelf_wait_2' },
  { world: null, icon: '🦪', art: 'art_3', parts: null, wait: 'shelf_wait_3' },
  { world: null, icon: '♦️', art: 'art_4', parts: null, wait: 'shelf_wait_4' },
  { world: null, icon: '🌟', art: 'art_5', parts: null, wait: 'shelf_wait_5' },
];

/**
 * The world of a place: the one of the registry that has this place (`WorldDef.shelf`, src/game/artifacts.ts), so a
 * world added to the registry takes its place by itself; with no registry known (a test of the shelf alone) - the
 * place's own.
 */
export function shelfWorld(p: ShelfPlace, i: number, worlds: readonly ArtifactWorld[] = knownWorlds()): string | null {
  if (!worlds.length) return p.world;
  return worlds.find((w) => w.shelf === i)?.id ?? null;
}

/** A place as the save has it: the artifact back (`found`), some of its parts (the world played only) or still waiting. */
export type PlaceState = { kind: 'found' } | { kind: 'parts'; n: number; of: number } | { kind: 'wait' };

/** The stored progress of a world, read without creating it (opening the book changes nothing). */
const stored = (save: Save, id: string): Partial<WorldState> => {
  const w = save.worlds[id] as unknown;
  return typeof w === 'object' && w !== null ? w as Partial<WorldState> : {};
};

/**
 * The state of each place of the shelf, from the save alone: `final` of its world, else - for the world played - the
 * number of its characters whose chain is finished, out of all of them.
 */
export function shelfState(save: Save, world: Pick<WorldEntry, 'id' | 'characters'> | null, worlds: readonly ArtifactWorld[] = knownWorlds()): PlaceState[] {
  return SHELF.map((p, i) => {
    const id = shelfWorld(p, i, worlds);
    if (!id) return { kind: 'wait' };
    const w = stored(save, id);
    if (artifactBack(save, id)) return { kind: 'found' };
    const chars = world && world.id === id ? world.characters ?? [] : [];
    const n = chars.filter((c) => (w.quests?.[c.id] ?? 0) >= c.steps.length).length;
    return n > 0 ? { kind: 'parts', n, of: chars.length } : { kind: 'wait' };
  });
}

/** The pictures of the pets (PETS, src/game/pets.ts) and of "no pet". */
export const PET_ICON: Record<string, string> = { fawn: '🦌', owlet: '🦉', bulchik: '🐲', zheleyka: '🧸', pushok: '🐑', khovrashok: '🐹', none: '🚫' };
/** The pictures of a world's secrets: the chest has its own. */
const SECRET_ICON = '✨', CHEST_ICON = '🎁';

type Tab = BookTab;
/**
 * The tabs and the panes of each. A tab comes with what fills it (the customer's «…книгу начинаем» of 2026-12-07: a tab
 * of nothing is a riddle of icons): the shelf always - her home in the book; the secrets, the collections and the picture
 * once the world she is in has one of them (they are that world's, as the book shows them), the pets and the
 * achievements once she has one; the talking book's (Season 2, src/ui/wordbook.ts) the words once she has met one, the
 * map of Pip and the notes once she has met Pip.
 */
const TABS: readonly { id: Tab; icon: string; label: Key; panes: readonly string[]; when?: (s: Save) => boolean }[] = [
  { id: 'shelf', icon: '🏆', label: 'shelf_title', panes: ['bookShelf'] }, { id: 'secrets', icon: '🗝️', label: 'book_secrets_t', panes: ['bookSecrets'] },
  { id: 'collect', icon: '🦋', label: 'book_collect_t', panes: ['bookCollect'] }, { id: 'picture', icon: '🧩', label: 'book_pic_t', panes: ['bookPicture'] },
  { id: 'pets', icon: '🐾', label: 'book_pets', panes: ['bookPets'] }, { id: 'ach', icon: '🏅', label: 'ach_book', panes: ['bookAch'] },
  // the scenes seen, to see again (the prologue, the world's cut-scenes): a tab of their own since every game has them -
  // three buttons more did not fit the row of the tabs at 844x390 (the lead's choice of 2026-12-12)
  { id: 'scenes', icon: '🎬', label: 'book_scenes_t', panes: ['bookScenes'], when: () => bookStories().length > 0 },
  // its pages: the words met, a page a world, then Pip's map and notes; one tab, so that the seven fit a row of the card on
  // a small phone too (667 wide: eight do not, and the shelf would leave the card)
  { id: 'words', icon: '🔤', label: 'book_words_t', panes: ['bookWords'], when: (s) => s.words.length > 0 || pipOpen(s) },
];
/**
 * The tabs filled by what they show (`bookThings`): the rest have their own rule or are always there. The collections'
 * tab is there too while the cauldron's recipes of the open worlds are to be read - they tell what to brew before any is.
 */
const BY_THINGS: readonly Tab[] = ['secrets', 'collect', 'picture', 'pets', 'ach'];
/** The tabs the book shows for `save` in the world played now. */
export const bookTabs = (save: Save, things: readonly BookThing[] = bookThings(save)): Tab[] =>
  TABS.filter((tb) => (BY_THINGS.includes(tb.id) ? things.some((x) => x.tab === tb.id) || (tb.id === 'collect' && shownRecipes(save).length > 0)
    : !tb.when || tb.when(save))).map((tb) => tb.id);

/** What window.__game reads of the book (src/game/debug.ts does not: the walkthrough reads the DOM and this). */
export const bookState = { opened: 0, firstSaid: false, tab: 'shelf' as Tab, opensOn: null as string | null };


const button = (cls: string, html: string, on: (() => void) | null) => {
  const b = document.createElement('button');
  b.className = cls; b.innerHTML = html;
  if (on) b.addEventListener('click', on); else b.disabled = true;
  return b;
};

let tab: Tab = 'shelf';
let pickedPlace = -1;
let pickedAch: string | null = null;

/** The things new as the book opened this time: their tiles lit while it stays open (./book-new.ts). */
let freshNow = new Set<string>();
const isNew = (key: string) => freshNow.has(key);
const lit = (key: string) => (isNew(key) ? ' new' : '');

/**
 * What the book shows, a key a thing (./book-new.ts): the achievements, the pets, the shelf (artifacts back, the chains
 * done of the world played), the changes in the worlds, the stories solved, the world played's secrets, finds and
 * picture, the special finds, the recipes brewed, the satchel, the words. Read from the save and the world played now.
 */
export function bookThings(save: Save, world: WorldEntry | null = achGame?.world ?? null, ws: WorldState | null = achGame?.ws ?? null): BookThing[] {
  const out: BookThing[] = [];
  ACHIEVEMENTS.forEach((a, i) => { if (a.id in save.achievements) out.push({ key: `ach:${a.id}`, tab: 'ach', sub: Math.floor(i / ACH_PAGE), at: save.achievements[a.id] }); });
  for (const p of foundPets(save)) out.push({ key: `pet:${p}`, tab: 'pets' });
  const states = shelfState(save, world);
  SHELF.forEach((p, i) => {
    const id = shelfWorld(p, i), s = states[i];
    if (id && s.kind === 'found') out.push({ key: `art:${id}`, tab: 'shelf', page: 'shelf' });
    else if (id && s.kind === 'parts') out.push({ key: `shelf:${id}:${s.n}`, tab: 'shelf', page: 'shelf' });
  });
  changesOf(save, dayKey(new Date()), shelfOrder()).forEach((c, i) => { if (c.got) out.push({ key: `chg:${changeId(c)}:${c.n}`, tab: 'shelf', page: 'changes', sub: Math.floor(i / CHANGE_PAGE) }); });
  solvedTales(save).forEach(({ tale }, i) => out.push({ key: `rid:${tale.id}`, tab: 'shelf', page: 'riddles', sub: Math.floor(i / RIDDLE_PAGE) }));
  // the map of the year (./book-year.ts): a sticker got, a custom met
  for (const k of Object.keys(save.year?.stickers ?? {})) out.push({ key: `year:${k}`, tab: 'shelf', page: 'year' });
  for (const c of customsOpen(save)) out.push({ key: `custom:${c}`, tab: 'shelf', page: 'year' });
  // the cards of the reserve (./book-reserve.ts): a card given
  for (const id of reserveCardsOf(save)) out.push({ key: `rcard:${id}`, tab: 'shelf', page: 'reserve' });
  if (world && ws) {
    for (const k of world.secrets ?? []) if (ws.flags[k] === true) out.push({ key: `sec:${world.id}:${k}`, tab: 'secrets' });
    const def = world.collect;
    if (def) {
      const found = foundOf(ws);
      for (const k of setKindsOf(def)) for (const i of itemsOf(def, k)) if (found.includes(i)) out.push({ key: `find:${world.id}:${i}`, tab: 'collect', page: 'sets' });
      for (const cell of pictureShown(world, ws)) out.push({ key: `pic:${world.id}:${cell}`, tab: 'picture' });
    }
  }
  for (const k of (Object.keys(COLLECT_KINDS) as CollectKind[]).filter(isSpecial)) {
    if (save.worlds[COLLECT_KINDS[k].world]?.flags?.[gotFlag(k)] === true) out.push({ key: `spec:${k}`, tab: 'collect', page: 'sets' });
  }
  for (const r of shownRecipes(save)) if (wasBrewed(save, r)) out.push({ key: `rec:${r.id}`, tab: 'collect', page: r.makes ? 'strong' : 'recipes' });
  // the recipe of a potion she wants (src/game/potion-wish.ts): the book opens on it, once (src/ui/book-new.ts RANK)
  const want = wishedPotions(save) as readonly string[];
  const wish = shownRecipes(save).find((r) => !r.makes && want.includes(r.gives));
  if (wish) out.push({ key: `wish:${wish.id}`, tab: 'collect', page: 'recipes' });
  if (hasSatchel(save)) out.push({ key: 'satchel', tab: 'collect', page: 'satchel' });
  for (const w of save.words) out.push({ key: `word:${w}`, tab: 'words' });
  return out;
}

/** Whether the book holds something not shown yet (the dot of its button): the things, and the words met new. */
export const bookHasNew = (save: Save): boolean => freshOf(save, bookThings(save)).length > 0 || wordbookState.fresh.size > 0;
/** The dot of the button of the book, read again (the game calls it as things come; the book as it closes). */
export function refreshBookDot(save: Save) { document.getElementById('btnBook')?.classList.toggle('news', bookHasNew(save)); }

/** The page of the tab open now, and its numbered page: where a thing shown now lies. */
const pageNow = (): { page?: string; sub?: number } => (tab === 'shelf' ? { page: shelfPage, sub: shelfPage === 'riddles' ? riddlePage : shelfPage === 'changes' ? changePage : undefined }
  : tab === 'collect' ? { page: collectPage } : tab === 'ach' ? { sub: achPage } : {});

/** The line of the cat on the free side, over the heroine: its text there and its clip (no bubble under the book). */
function sayLine(key: SpokenKey | null) {
  const box = $('bookSay');
  $('bookSayText').textContent = key ? t(key) : '';
  box.classList.toggle('quiet', !key);
  if (key) void say(key, voiceText(key), 'story');
}

function renderTabs(save: Save, things: readonly BookThing[]) {
  const box = $('bookTabs');
  box.innerHTML = '';
  const shown = bookTabs(save, things), unseen = new Set(freshOf(save, things).map((x) => x.tab));
  if (!shown.includes(tab)) tab = 'shelf';
  // one tab alone (a new game: the shelf) is no row of tabs
  if (shown.length > 1) {
    for (const tb of TABS) {
      if (!shown.includes(tb.id)) continue;
      const fresh = unseen.has(tb.id) || (tb.id === 'words' && wordbookState.fresh.size > 0);
      const b = button((tb.id === tab ? 'sel' : '') + (fresh ? ' fresh' : ''), signHtml(`book-${tb.id}`, tb.icon), () => openTab(save, tb.id));
      b.dataset.tab = tb.id; b.setAttribute('aria-label', t(tb.label)); b.title = t(tb.label);
      box.appendChild(b);
    }
  }
  box.classList.toggle('many', shown.length > 6);
  for (const tb of TABS) for (const pane of tb.panes) document.getElementById(pane)?.classList.toggle('hidden', tb.id !== tab);
  // the tabs of the talking book have no use for the stars, the chest and the scenes of the shelf: the room is the words'
  $('book').dataset.tab = tab;
  bookState.tab = tab;
}

/** A tap on a tab: the page of words says hello on its first look; leaving it ends its game and its English. */
function openTab(save: Save, to: Tab) {
  const from = tab;
  tab = to;
  if (from === 'words' && to !== 'words') wordsLeft();
  // the cat's line of the shelf is not the talking book's (R20: there the cat says nothing)
  if (to === 'words') sayLine(null);
  renderProfile(save);
  if (to === 'words' && from !== 'words') wordsOpened(save);
}

function renderShelf(save: Save, world: WorldEntry | null) {
  const states = shelfState(save, world), box = $('shelf');
  if (pickedPlace < 0) pickedPlace = Math.max(0, SHELF.findIndex((p, i) => shelfWorld(p, i) === world?.id));
  const text = (p: ShelfPlace, s: PlaceState) => (s.kind === 'found' ? t('shelf_found')
    : s.kind === 'parts' && p.parts ? tf('shelf_parts', { n: s.n, of: s.of, parts: t(p.parts) }) : t(p.wait));
  box.innerHTML = '';
  const cards = postcards(save);
  SHELF.forEach((p, i) => {
    const s = states[i];
    const cap = s.kind === 'found' ? '✨' : s.kind === 'parts' ? `${s.n}/${s.of}` : '';
    const pw = knownWorlds().find((k) => k.id === shelfWorld(p, i));
    // every point of its world got: the gold frame, as by its nest on the Great Tree (PLAY-36)
    const gold = !!pw && fullyExplored(exploreOf(save, pw));
    const wid = shelfWorld(p, i), key = !wid ? '' : s.kind === 'found' ? `art:${wid}` : s.kind === 'parts' ? `shelf:${wid}:${s.n}` : '';
    const cls = 'place' + (s.kind === 'found' ? ' found' : s.kind === 'parts' ? ' parts' : ' sil') + (gold ? ' gold' : '') + (i === pickedPlace ? ' sel' : '') + lit(key);
    // the postcard of its world, once she has been there (the lead's choice of 2026-12-10: a postcard for the first visit,
    // the artifact stays the reason to come back): a 🖼️ in the corner; a tap on the place picked opens it large
    const card = !!wid && cards.includes(wid);
    const b = button(cls + (card ? ' card' : ''), `<span class="ic">${p.icon}</span><span class="cap">${cap}</span>${card ? '<span class="pc">🖼️</span>' : ''}`,
      () => { if (card && pickedPlace === i) { void openPostcard(cards, wid!); return; } pickedPlace = i; renderShelf(save, world); });
    if (card) b.dataset.card = wid!;
    const id = shelfWorld(p, i);
    b.dataset.place = String(i); b.dataset.state = s.kind; if (id) b.dataset.world = id;
    b.setAttribute('aria-label', card ? `${t(p.art)} · ${t('book_card')}` : t(p.art));
    box.appendChild(b);
  });
  const p = SHELF[pickedPlace];
  // the explorer's key (PLAY-36): how much of the world of the place picked she explored, once she was there
  const id = shelfWorld(p, pickedPlace), w = id ? knownWorlds().find((k) => k.id === id) : undefined;
  const e = w && save.worlds[w.id] !== undefined ? exploreOf(save, w) : null;
  const explored = e && e.of > 0 ? `<span class="explored">${t('book_explored')} ${exploreDots(e, gatesArch(w!) && save.freeArches !== true)}</span>` : '';
  $('shelfSay').innerHTML = `<b>${t(p.art)}</b> · ${text(p, states[pickedPlace])}${explored}`;
}

/** The worlds whose postcard she has: been there, its file in the build - in the shelf's order, then the hub and the glade. */
const CARD_ORDER_TAIL = ['hub', 'glade'] as const;
export const postcards = (save: Save): string[] =>
  [...shelfOrder(), ...CARD_ORDER_TAIL].filter((w) => save.worlds[w] !== undefined && artThere(cardArt(w)));

/** A picture of the book large over it (./drawing-view.ts), if it is loaded; else nothing (its emoji tile is all there is). */
function showLarge(name: string) {
  const img = artNow(name);
  if (img) showArt(img, name);
}

/** The postcards large, from `at`: ← → on the frame leaf through them (a picture not loaded yet is waited for). */
async function openPostcard(cards: readonly string[], at: string) {
  let i = Math.max(0, cards.indexOf(at));
  const load = async (k: number) => { const n = cardArt(cards[k]); return (await artOf(n)) ? artNow(n) : null; };
  const first = await load(i);
  if (!first) return;
  if (cards.length < 2) { showArt(first, cardArt(cards[i])); return; }
  const leaf = (dir: 1 | -1) => {
    const b = document.createElement('button');
    b.className = `dv-leaf ${dir < 0 ? 'prev' : 'next'}`; b.textContent = '→';
    b.setAttribute('aria-label', t(dir < 0 ? 'book_card_prev' : 'book_card_next'));
    b.addEventListener('click', async () => {
      const k = (i + dir + cards.length) % cards.length, img = await load(k);
      if (img) { i = k; swapArt(img, cardArt(cards[k])); }
    });
    return b;
  };
  showArt(first, cardArt(cards[i]), () => {}, [leaf(-1), leaf(1)]);
}

/**
 * The pages of the shelf's tab (PLAY-54): the shelf, and «Що змінилось у світах» - what she changed in the worlds and
 * they keep (src/game/changes.ts), two buttons by the page as the collections' (a page and not an eighth tab: seven fill
 * the row of a small phone). The second is there once a world of its list is open; the book opens on the shelf.
 * The third, «Розвʼязані задачки» (PLAY-63), once she has solved a funny word problem: the stories solved, each read again
 * with a tap - no task, no reward, nothing recorded.
 */
type ShelfPage = 'shelf' | 'changes' | 'riddles' | 'school' | 'year' | 'reserve';
let shelfPage: ShelfPage = 'shelf';
let pickedChange: string | null = null;
/** The things new today the page has been opened with since the page was loaded: its button glows until then. */
let freshSeen = '';
/** What the walkthrough reads of the shelf's pages (?debug). */
export const shelfPages = { page: () => shelfPage };

/** The worlds in the order of the shelf's places (the page's order), and the picture of a world's place (its badge). */
const shelfOrder = () => SHELF.map((p, i) => shelfWorld(p, i)).filter((w): w is string => w !== null);
// the hub has no place on the shelf: its tile (the Tree in bloom, WORLD-06) has the Tree for its badge
const worldIcon = (world: string) => SHELF.find((p, i) => shelfWorld(p, i) === world)?.icon ?? (world === 'hub' ? '🌳' : '🌍');
const changeId = (c: Change) => `${c.world}/${c.key}`;
const caption = (c: Change) => tf(c.caption, { n: c.n });

function renderShelfPages(save: Save) {
  const tiles = changesOf(save, dayKey(new Date()), shelfOrder()), box = $('shelfPages'), solved = solvedTales(save);
  box.innerHTML = '';
  if (!tiles.length && shelfPage === 'changes') shelfPage = 'shelf';
  if (!solved.length && shelfPage === 'riddles') shelfPage = 'shelf';
  const school = schoolShown(save);
  if (!school && shelfPage === 'school') shelfPage = 'shelf';
  const year = yearShown(save);
  if (!year && shelfPage === 'year') shelfPage = 'shelf';
  const reserve = reserveCardsShown(save);
  if (!reserve && shelfPage === 'reserve') shelfPage = 'shelf';
  const fresh = tiles.filter((c) => c.fresh).map(changeId).join(' ');
  if (shelfPage === 'changes') freshSeen = fresh;
  const pages = ([['shelf', iconHtml('trophy'), t('shelf_title')], ['changes', iconHtml('sprout'), t('chg_title')], ['riddles', iconHtml('scroll'), t('book_riddles_t')], ['school', '🔔', t('school_title')], ['year', '🗺️', t('year_title')], ['reserve', '📷', t('reserve_cards_title')]] as const)
    .filter(([id]) => id === 'shelf' || (id === 'changes' ? tiles.length > 0 : id === 'riddles' ? solved.length > 0 : id === 'year' ? year : id === 'reserve' ? reserve : school));
  if (pages.length > 1) {
    for (const [id, icon, label] of pages) {
      const b = button((id === shelfPage ? 'sel' : '') + (id === 'changes' && fresh && fresh !== freshSeen ? ' fresh' : ''), icon,
        () => { shelfPage = id; pickedChange = null; changePage = 0; pickedRiddle = null; forgetSchoolPick(); forgetYearPick(); forgetReservePick(); renderProfile(save); });
      b.dataset.page = id; b.setAttribute('aria-label', label); b.title = label;
      box.appendChild(b);
    }
  }
  // on the page of the changes three pages two by two on a phone on its side (the collections' rule, `pairs`): a column of
  // three is taller than its two rows of tiles there (the stories' six columns need the width: theirs stays a column); on
  // the report card's a column of four ran over the shop's button under a head of two lines (./book-school.css draws its
  // cards and seals smaller there to give the pairs their width)
  // five pages or more (the reserve's cards make six): never a column - it ran out of the window under the shelf (844x390,
  // 2026-12-14). Three by three (`threes`) where the page is short - the changes (their pairs in three rows met the shop's
  // button), the report card, the reserve's cards; pairs where it needs the width - the shelf's places, the stories' six
  // columns and their own pages, the map of the year
  const many = pages.length > 4, threes = many && (shelfPage === 'changes' || shelfPage === 'school' || shelfPage === 'reserve');
  box.classList.toggle('threes', threes);
  box.classList.toggle('pairs', !threes && (many || (pages.length > 2 && shelfPage === 'changes') || (pages.length > 3 && (shelfPage === 'school' || shelfPage === 'year' || shelfPage === 'reserve'))));
  $('bookShelf').dataset.page = shelfPage;
  renderChanges(tiles, save);
  renderRiddles(solved, save);
  // «Табель» (./book-school.ts): its line is the page's line under it
  if (shelfPage === 'school') renderSchool($('school'), $('shelfSay'), save, worldIcon, shelfOrder(), showLarge);
  else $('school').innerHTML = '';
  // «Карта року» (./book-year.ts): the same, its line the page's
  if (shelfPage === 'year') renderYear($('year'), $('shelfSay'), save, worldIcon, isNew, showLarge);
  else $('year').innerHTML = '';
  // «Звірі заповідника» (./book-reserve.ts): the same, its line the page's
  if (shelfPage === 'reserve') renderReserve($('reserveCards'), $('shelfSay'), save, isNew, showLarge);
  else $('reserveCards').innerHTML = '';
}

/** The stories solved, in the order first solved, with how many times; a story struck out since is not shown. */
export function solvedTales(save: Save): { tale: Tale; n: number }[] {
  return Object.entries(save.riddlesSolved ?? {}).flatMap(([id, n]) => { const tale = ALL_TALES.find((x) => x.id === id); return tale ? [{ tale, n }] : []; });
}
/** The stories solved by pages of this many: two rows of six (PLAY-63). */
export const RIDDLE_PAGE = 12;
let riddlePage = 0;
let pickedRiddle: string | null = null;
/** What the walkthrough reads of the page of the stories solved (?debug). */
export const riddlePages = { page: () => riddlePage, picked: () => pickedRiddle };
/** The picture of a story: the thing of its first number, a scroll for a story with no numbers to draw. */
const riddleIcon = (tale: Tale) => (isFixedTale(tale) ? '📜' : Object.values(tale.emoji ?? {})[0] ?? '📜');
/** A story read again: its text in the language of the game, its numbers those of the book (the same every time). */
export const riddleText = (tale: Tale) => riddleExample(tale.level, tale, createRng(`book:${tale.id}`)).body.uk;

/**
 * «Розвʼязані задачки»: a tile a story solved (×n when solved again), by pages of RIDDLE_PAGE - every tile drawn, those
 * of other pages hidden, the pages' numbers at the side; a tap reads the story again in place of the tiles (the line
 * under them counts them). Nothing here gives a star or records a task.
 */
function renderRiddles(solved: readonly { tale: Tale; n: number }[], save: Save) {
  const box = $('riddles'), pagesBox = $('riddlePages');
  box.innerHTML = ''; pagesBox.innerHTML = '';
  if (shelfPage !== 'riddles') { pickedRiddle = null; delete $('bookShelf').dataset.read; return; }
  const pages = Math.ceil(solved.length / RIDDLE_PAGE);
  if (riddlePage >= pages) riddlePage = 0;
  if (pages > 1) {
    for (let i = 0; i < pages; i++) {
      const b = button(i === riddlePage ? 'sel' : '', String(i + 1), () => { riddlePage = i; pickedRiddle = null; renderProfile(save); });
      b.dataset.page = String(i); b.setAttribute('aria-label', `${t('book_riddles_t')} ${i + 1}`); b.title = b.getAttribute('aria-label')!;
      pagesBox.appendChild(b);
    }
  }
  solved.forEach(({ tale, n }, i) => {
    const b = button('tile rid got' + (pickedRiddle === tale.id ? ' sel' : '') + lit(`rid:${tale.id}`) + (Math.floor(i / RIDDLE_PAGE) === riddlePage ? '' : ' hidden'),
      `<span class="ic">${riddleIcon(tale)}</span>${n > 1 ? `<b class="xn">×${n}</b>` : ''}`, () => { pickedRiddle = tale.id; renderRiddles(solved, save); });
    b.dataset.riddle = tale.id; b.dataset.page = String(Math.floor(i / RIDDLE_PAGE)); b.setAttribute('aria-label', riddleText(tale));
    box.appendChild(b);
  });
  // the story picked read again in place of the tiles; a tap on its text - back to them
  const picked = solved.find((x) => x.tale.id === pickedRiddle), read = $('riddleText');
  read.textContent = picked ? riddleText(picked.tale) : '';
  read.dataset.riddle = picked?.tale.id ?? '';
  read.onclick = () => { pickedRiddle = null; renderRiddles(solved, save); };
  if (picked) $('bookShelf').dataset.read = '1'; else delete $('bookShelf').dataset.read;
  $('shelfSay').textContent = `${t('book_riddles_t')}: ${tf('book_count', { n: solved.length, of: ALL_TALES.length })}`;
}

/**
 * «Що змінилось у світах»: a tile a thing - in colour with its world's badge once changed (✨ the day it changed), a
 * silhouette until then; a tap on a changed one tells it in the line under them, which counts them otherwise. By pages
 * of CHANGE_PAGE (two rows of four; on a phone on its side the page buttons two by two): every world's episodes add their rows, and a game that has
 * been to all the worlds holds more of them than a phone on its side has room for - every tile drawn, those of other
 * pages hidden, the pages' numbers at the side.
 */
export const CHANGE_PAGE = 8;
let changePage = 0;
/** What the walkthrough reads of the page of the changes (?debug). */
export const changePages = { page: () => changePage };
function renderChanges(tiles: readonly Change[], save: Save) {
  const box = $('changes'), pagesBox = $('changePages');
  box.innerHTML = ''; pagesBox.innerHTML = '';
  if (shelfPage !== 'changes') return;
  const pages = Math.ceil(tiles.length / CHANGE_PAGE);
  if (changePage >= pages) changePage = 0;
  pagesBox.classList.toggle('pairs', pages > 2);
  if (pages > 1) {
    for (let i = 0; i < pages; i++) {
      const b = button(i === changePage ? 'sel' : '', String(i + 1), () => { changePage = i; pickedChange = null; renderProfile(save); });
      b.dataset.page = String(i); b.setAttribute('aria-label', `${t('chg_title')} ${i + 1}`); b.title = b.getAttribute('aria-label')!;
      pagesBox.appendChild(b);
    }
  }
  tiles.forEach((c, i) => {
    const id = changeId(c), badge = `<span class="wb">${worldIcon(c.world)}</span>`, page = Math.floor(i / CHANGE_PAGE), off = page === changePage ? '' : ' hidden';
    let el: HTMLElement;
    if (c.got) {
      el = button('tile chg got' + (pickedChange === id ? ' sel' : '') + lit(`chg:${id}:${c.n}`) + off,
        `<span class="ic">${c.icon}</span>${badge}${c.n > 1 ? `<b class="xn">×${c.n}</b>` : ''}${c.fresh ? '<span class="nw">✨</span>' : ''}`,
        () => { pickedChange = id; renderChanges(tiles, save); if (c.view === 'drawing') showDrawing(); else showLarge(c.art); });
      el.setAttribute('aria-label', caption(c));
    } else {
      el = document.createElement('div');
      el.className = 'tile chg sil' + off;
      el.innerHTML = `<span class="ic">${c.icon}</span>${badge}`;
    }
    putArt(el.querySelector<HTMLElement>('.ic'), c.art);
    el.dataset.change = id; el.dataset.state = c.got ? 'got' : 'sil'; el.dataset.page = String(page);
    if (c.fresh) el.dataset.fresh = '1';
    box.appendChild(el);
  });
  const picked = tiles.find((c) => c.got && changeId(c) === pickedChange), n = changedCount(tiles);
  $('shelfSay').textContent = picked ? caption(picked) : n ? tf('chg_count', { n }) : t('chg_none');
}

function renderSecrets(world: WorldEntry | null, ws: { flags: Record<string, boolean> } | null) {
  const list = world?.secrets ?? [], box = $('secrets');
  box.innerHTML = '';
  let n = 0;
  for (const k of list) {
    const got = ws?.flags[k] === true;
    if (got) n++;
    const d = document.createElement('div');
    d.className = 'tile secret' + (got ? ` got${lit(`sec:${world!.id}:${k}`)}` : ' sil');
    d.dataset.flag = k;
    d.innerHTML = `<span class="ic">${k === world?.chest ? CHEST_ICON : SECRET_ICON}</span>${got ? `<span class="cap">${t('found')}</span>` : ''}`;
    box.appendChild(d);
  }
  $('secretsSay').textContent = tf('book_secrets', { n, of: list.length });
}

/**
 * The collections of the world played (PLAY-25): a row a kind - its picture, its six finds (in colour when found, a
 * silhouette until then, R14) and how many of them; the line under the rows counts the whole sets.
 */
function renderCollect(world: WorldEntry | null, ws: WorldState | null, save: Save) {
  const def = world?.collect, box = document.getElementById('collect');
  if (!box) return;
  box.innerHTML = '';
  const found = ws ? foundOf(ws) : [];
  const kinds = def ? setKindsOf(def) : [];        // the pieces of the picture are on their own tab
  for (const k of kinds) {
    const ids = itemsOf(def!, k), got = ids.filter((i) => found.includes(i)).length;
    const row = document.createElement('div');
    row.className = 'crow' + (got === ids.length ? ' whole' : '');
    row.dataset.kind = k; row.dataset.got = String(got);
    row.innerHTML = `<span class="cname">${t(`collect_${k}` as Key)}</span>`
      + ids.map((i) => `<span class="cell${found.includes(i) ? ` got${lit(`find:${world!.id}:${i}`)}` : ' sil'}" data-item="${i}">${findIcon(k)}</span>`).join('')
      + `<span class="cn">${tf('book_count', { n: got, of: ids.length })}</span>`;
    box.appendChild(row);
  }
  // the special finds of the five worlds (PLAY-41, the customer's word of 2026-12-01): a row of five silhouettes - one
  // taken at least once in its world in colour, with how many she has; the others grey
  // of the worlds the game has: a world of a grey build (the reserve) has no cell in the published book
  const specials = (Object.keys(COLLECT_KINDS) as CollectKind[]).filter((k) => isSpecial(k) && knownWorlds().some((w) => w.id === COLLECT_KINDS[k].world));
  if (specials.length) {
    const row = document.createElement('div');
    row.className = 'crow specials';
    const got = specials.filter((k) => save.worlds[COLLECT_KINDS[k].world]?.flags?.[gotFlag(k)] === true);
    row.dataset.got = String(got.length);
    row.innerHTML = `<span class="cname" title="${t('collect_specials')}">✨</span>` + specials.map((k) => got.includes(k)
      ? `<span class="cell got${lit(`spec:${k}`)}" data-kind="${k}" title="${t(`collect_${k}` as Key)}">${findIcon(k)}<b class="xn">×${inStash(save, k)}</b></span>`
      : `<span class="cell sil" data-kind="${k}">${findIcon(k)}</span>`).join('');
    box.appendChild(row);
  }
  const whole = def ? kinds.filter((k) => setDone(def, k, found)).length : 0;
  // the rainbow drops up high (taken in flight, src/game/collections.ts isHigh): how many of the world's, by their icon
  const high = def ? def.items.flatMap((it, i) => (isHigh(it.kind) ? [i] : [])) : [];
  const drops = high.length ? ` · ${COLLECT_KINDS.rainbow.icon} ${high.filter((i) => found.includes(i)).length}/${high.length}` : '';
  $('collectSay').textContent = (kinds.length ? tf('book_collect', { n: whole, of: kinds.length }) : t('book_collect_none')) + drops;
}

/**
 * The pages of the tab of the collections: the collections of the world played, and «Рецепти» - the recipes of the
 * cauldron (the customer's word of 2026-11-28: a page of the book), two buttons by the page. A second page and not an
 * eighth tab: seven tabs and the scenes again fill the row of a phone held flat (844x390).
 */
let collectPage: 'sets' | 'recipes' | 'strong' | 'satchel' = 'sets';
/** What the walkthrough reads of the tab of the collections (?debug). */
export const collectState = { page: () => collectPage };

function renderCollectPages(save: Save, persist: () => void) {
  const box = $('collectPages');
  box.innerHTML = '';
  // the satchel's page (PLAY-61): once she has it
  const satchel = hasSatchel(save);
  if (collectPage === 'satchel' && !satchel) collectPage = 'sets';
  // the strong recipes (PLAY-41) on a page of their own: fifteen recipes on one page ran into its line on a phone held flat
  const strong = shownRecipes(save).some((r) => r.makes);
  if (collectPage === 'strong' && !strong) collectPage = 'recipes';
  type Page = typeof collectPage;
  const pages: [Page, string, string][] = [['sets', '🦋', t('book_collect_t')], ['recipes', '📜', t('book_recipes_t')], ...(strong ? [['strong', '📜<sup class="x3">×3</sup>', `${t('book_recipes_t')} ×3`] as [Page, string, string]] : []),
    ...(satchel ? [['satchel', '🎒', t('satchel_t')] as [Page, string, string]] : [])];
  for (const [id, icon, label] of pages) {
    const b = button(id === collectPage ? 'sel' : '', icon, () => { collectPage = id; renderProfile(save); });
    b.dataset.page = id; b.setAttribute('aria-label', label); b.title = label;
    box.appendChild(b);
  }
  // four pages stand two by two on a phone held flat (src/style.css)
  box.classList.toggle('pairs', pages.length > 3);
  $('collect').classList.toggle('hidden', collectPage !== 'sets');
  $('recipes').classList.toggle('hidden', collectPage !== 'recipes' && collectPage !== 'strong');
  $('satchel').classList.toggle('hidden', collectPage !== 'satchel');
  if (collectPage === 'recipes' || collectPage === 'strong') renderRecipes(save, collectPage === 'strong');
  if (collectPage === 'satchel') renderSatchel(save, persist);
}

/**
 * The satchel's page (PLAY-61, src/game/satchel.ts): a tile a kind she may put on its flap - the one on it marked while
 * she wears it - and ✕ to take it off; a tap chooses and the heroine wears it at once. The line under them tells which.
 */
function renderSatchel(save: Save, persist: () => void) {
  const box = $('satchel');
  box.innerHTML = '';
  const now = satchelWorn(save) ? satchelFindOf(save) : null;
  const pick = (k: CollectKind | null) => { if (chooseSatchel(save, k)) { persist(); wearSatchelNow(); } renderSatchel(save, persist); };
  for (const k of satchelKinds(save)) {
    const name = t(`collect_${k}` as Key), b = button('tile sat' + (k === now ? ' got sel' : ''), `<span class="ic">${findIcon(k)}</span>`, () => pick(k));
    b.dataset.kind = k; b.setAttribute('aria-label', name); b.title = name;
    box.appendChild(b);
  }
  const off = button('tile sat off' + (satchelWorn(save) ? '' : ' sel'), '<span class="ic">✕</span>', () => pick(null));
  off.dataset.kind = 'none'; off.setAttribute('aria-label', t('satchel_off')); off.title = t('satchel_off');
  box.appendChild(off);
  $('collectSay').textContent = now ? tf('satchel_on', { name: t(`collect_${now}` as Key) }) : t('satchel_pick');
}

/**
 * «Рецепти»: the recipes she may see (those of the open worlds, PLAY-26 - never one of a world not open), each with the
 * finds it asks and the potion it gives: brewed once - in colour, not yet - the potion a silhouette.
 */
function renderRecipes(save: Save, strong = false) {
  const box = $('recipes'), list = shownRecipes(save).filter((r) => !!r.makes === strong);
  // the recipe of a potion she wants (src/game/potion-wish.ts: a place told of, the wings' card short of it) glows, its
  // potion in colour: the card's 🏮 and the book's recipe are one picture
  const want = wishedPotions(save), wish = list.find((r) => (want as readonly string[]).includes(r.gives));
  box.innerHTML = '';
  for (const r of list) {
    const done = wasBrewed(save, r), d = document.createElement('div');
    d.className = 'recipe' + (done ? ` got${lit(`rec:${r.id}`)}` : ' sil') + (r === wish ? ' wish' : '');
    d.dataset.recipe = r.id;
    d.title = t(`supn_${r.gives}` as Key);
    d.innerHTML = `<span class="need">${kindsOfRecipe(r).map((k) => `<i>${findIcon(k)}${r.alt?.[k] ? `/${findIcon(r.alt[k]!)}` : ''}${r.need[k]}</i>`).join(' ')}</span><span class="ic">${SUPPLY_LOOK[r.gives].icon}${makesOf(r) > 1 ? `<sup class="x3">×${makesOf(r)}</sup>` : ''}</span>`;
    box.appendChild(d);
  }
  // the promises (src/game/potion-ask.ts): a resident hinted at a potion of a world not open yet - its picture over the
  // potion's silhouette, the recipe unknown
  for (const a of strong ? [] : promises(save)) {
    const d = document.createElement('div');
    d.className = 'recipe promise sil';
    d.dataset.promise = a.who;
    d.title = tf('book_promise', { who: a.emoji });
    d.innerHTML = `<span class="need">${a.emoji} ?</span><span class="ic">${SUPPLY_LOOK[a.potion].icon}</span>`;
    box.appendChild(d);
  }
  $('collectSay').textContent = tf('book_recipes', { n: list.filter((r) => wasBrewed(save, r)).length, of: list.length });
}

/**
 * The picture of the world played (PLAY-29): its frame cut into cells; a piece found lies in its cell (the part of the
 * frame that is its), one not found is a silhouette (R14). Whole, a tap on it plays its scene again: it comes alive.
 */
/** The cells of the picture of the world played that are in its frame: set there with an easel, else found. */
function pictureShown(world: WorldEntry, ws: WorldState): number[] {
  const def = world.collect;
  if (!def?.picture) return [];
  const found = foundOf(ws), cells = world.easel ? setCells(def, ws.flags ?? {}) : null;
  return piecesOf(def).flatMap((id, i) => ((cells ? cells.includes(i) : found.includes(id)) ? [i] : []));
}

function renderPicture(world: WorldEntry | null, ws: WorldState | null) {
  const def = world?.collect, pic = def?.picture, box = document.getElementById('picture');
  if (!box) return;
  box.innerHTML = '';
  if (!def || !pic) { $('pictureSay').textContent = t('book_pic_none'); return; }
  // with an easel (PLAY-29, src/game/easel.ts) a piece is in the frame once she has set it there; without one, once found
  const easel = !!world?.easel, flags = ws?.flags ?? {};
  const found = ws ? foundOf(ws) : [], ids = piecesOf(def);
  const shown = (id: number, cell: number) => (easel ? setCells(def, flags).includes(cell) : found.includes(id));
  const whole = easel ? pictureSet(def, flags) : pictureDone(def, found);
  const url = `${import.meta.env.BASE_URL}${pic.image}.webp`;
  box.style.setProperty('--cols', String(pic.cols)); box.style.setProperty('--rows', String(pic.rows));
  box.classList.toggle('whole', whole);
  ids.forEach((id, i) => {
    const c = document.createElement('span'), got = shown(id, i), col = i % pic.cols, row = Math.floor(i / pic.cols);
    c.className = 'pcell' + (got ? ` got${lit(`pic:${world!.id}:${i}`)}` : ' sil');
    c.dataset.item = String(id); c.dataset.cell = String(i);
    if (got) {
      c.style.backgroundImage = `url("${url}")`;
      c.style.backgroundSize = `${pic.cols * 100}% ${pic.rows * 100}%`;
      c.style.backgroundPosition = `${pic.cols > 1 ? (col / (pic.cols - 1)) * 100 : 0}% ${pic.rows > 1 ? (row / (pic.rows - 1)) * 100 : 0}%`;
    } else c.innerHTML = findIcon('piece');
    box.appendChild(c);
  });
  box.onclick = whole ? () => showPicture(pic) : null;
  const got = ids.filter((id, i) => shown(id, i)).length;
  $('pictureSay').textContent = whole ? t('book_pic_done') : tf('book_pic', { n: got, of: ids.length });
}

function renderPets(save: Save, persist: () => void) {
  const found = foundPets(save), box = $('pets');
  box.innerHTML = '';
  // A pet chosen (not "none"): the cat says so - its line by the heroine, over the book.
  const pick = (id: string | null) => { if (choosePet(save, id)) { persist(); if (id) sayLine('pet_chosen'); } renderPets(save, persist); };
  // a pet of a world not in this build (one still grey, src/worlds/index.ts) is no silhouette: no riddle of a world
  // that is not there; found (a save of a later build) it is shown all the same. No worlds known (a page of tests): all.
  const worlds = new Set(knownWorlds().map((w) => w.id));
  for (const p of PETS.filter((x) => found.includes(x.id) || !worlds.size || worlds.has(x.world))) {
    const got = found.includes(p.id);
    const b = button('tile pet' + (got ? lit(`pet:${p.id}`) : ' sil') + (got && save.pet === p.id ? ' sel' : ''),
      `<span class="ic">${PET_ICON[p.id] ?? '❔'}</span><span class="cap">${got ? t(`pet_${p.id}` as Key) : t('ach_locked')}</span>`,
      got ? () => pick(p.id) : null);
    b.dataset.pet = p.id;
    box.appendChild(b);
  }
  // "No pet": only when there is one to leave at home.
  if (found.length) {
    const b = button('tile pet' + (save.pet == null ? ' sel' : ''), `<span class="ic">${PET_ICON.none}</span>`, () => pick(null));
    b.dataset.pet = 'none'; b.setAttribute('aria-label', t('book_no_pet'));
    box.appendChild(b);
  }
  $('petsSay').textContent = found.length ? t('book_pet_pick') : t('book_pet_none');
}

/**
 * The achievements by pages of ACH_PAGE (two rows of five; the customer's lead, 2026-12-06): fifteen in rows of seven
 * under the tallest head of a session ran into the book's buttons on a phone on its side, and more are coming. Every
 * tile is drawn, those of other pages hidden; the pages are buttons at the side, as the collections' pages.
 */
export const ACH_PAGE = 10;
let achPage = 0;
function renderAch(save: Save) {
  const box = $('achs'), pagesBox = $('achPages');
  box.innerHTML = ''; pagesBox.innerHTML = '';
  const pages = Math.ceil(ACHIEVEMENTS.length / ACH_PAGE);
  if (achPage >= pages) achPage = 0;
  if (pages > 1) {
    for (let i = 0; i < pages; i++) {
      const b = button(i === achPage ? 'sel' : '', String(i + 1), () => { achPage = i; renderProfile(save); });
      b.dataset.page = String(i); b.setAttribute('aria-label', `${t('ach_book')} ${i + 1}`); b.title = b.getAttribute('aria-label')!;
      pagesBox.appendChild(b);
    }
  }
  ACHIEVEMENTS.forEach((a, i) => {
    const got = a.id in save.achievements;
    const b = button('ach' + (got ? ` got${lit(`ach:${a.id}`)}` : ' sil') + (pickedAch === a.id ? ' sel' : '') + (Math.floor(i / ACH_PAGE) === achPage ? '' : ' hidden'),
      `<span class="ic">${a.icon}</span><span class="cap">${got ? t(`ach_${a.id}_t` as Key) : t('ach_locked')}</span>`,
      () => { pickedAch = a.id; renderAch(save); if (got) showLarge(achArt(a.id)); });
    putArt(b.querySelector<HTMLElement>('.ic'), achArt(a.id));
    b.dataset.id = a.id; b.dataset.state = got ? 'got' : 'sil'; b.dataset.page = String(Math.floor(i / ACH_PAGE));
    box.appendChild(b);
  });
  const a = ACHIEVEMENTS.find((x) => x.id === pickedAch);
  $('achSay').innerHTML = a
    ? `<b>${a.id in save.achievements ? t(`ach_${a.id}_t` as Key) : t('ach_locked')}</b> · ${t(`ach_${a.id}_d` as Key)}`
    : `${t('ach_book')}: ${tf('book_count', { n: ACHIEVEMENTS.filter((x) => x.id in save.achievements).length, of: ACHIEVEMENTS.length })}`;
}

/** A seen cut-scene of the world (WORLD-13, src/game/story.ts): the book shows it again with a button of its own. */
export interface BookStory { id: string; icon: string; title: Key; play(): void }
let bookStories: () => readonly BookStory[] = () => [];
let closeForStory: () => void = () => {};
/** The scenes of the world played now, read at every opening (the start of the game sets it), and how the book closes for one. */
export function setBookStories(list: () => readonly BookStory[], close: () => void) { bookStories = list; closeForStory = close; }

function renderStories() {
  const box = document.getElementById('bookStories');
  if (!box) return;
  box.innerHTML = '';
  for (const st of bookStories()) {
    // a tap closes the book and plays the scene again; nothing is recorded
    const b = button('story-again', `<span class="ic">▶ ${st.icon}</span><span class="nm">${t(st.title)}</span>`, () => { closeForStory(); st.play(); });
    b.dataset.story = st.id; b.setAttribute('aria-label', t(st.title)); b.title = t(st.title);
    box.appendChild(b);
  }
}

/**
 * Draws every section of the profile from `save` and the world played now (`achGame`, read at this call); `persist`
 * stores the save after the choice of a pet.
 */
export function renderProfile(save: Save, persist: () => void = () => achGame?.persist()) {
  const g = achGame, world = g?.world ?? null, ws = g?.ws ?? null;
  const things = bookThings(save, world, ws), { page, sub } = pageNow();
  // what lies on the tab and page open now is shown: no longer new (its tile stays lit while the book is open)
  if (markSeen(save, things.filter((x) => onPage(x, tab, page, sub)))) persist();
  renderTabs(save, things);
  renderShelf(save, world);
  renderShelfPages(save);   // after the shelf: its page of the changes writes the line under them
  renderSecrets(world, ws);
  renderCollect(world, ws, save);
  renderCollectPages(save, persist);
  renderPicture(world, ws);
  renderPets(save, persist);
  renderAch(save);
  renderStories();
  renderWords(save, tab === 'words');
  renderMap(save);
  renderNotes(save);
}

/**
 * The book opens (true) or closes (false): the heroine close up on the free side, the shelf first; on the very first
 * opening the cat introduces the shelf (subtitle only).
 */
export function bookView(open: boolean, save: Save) {
  heroCloseup(open);
  // A page without the profile's markup (a unit test of the parents' section builds only its own ids): nothing to draw.
  if (!document.getElementById('bookTabs')) return;
  wordbookView(open);
  if (!open) { sayLine(null); freshNow = new Set(); refreshBookDot(save); return; }
  tab = 'shelf'; pickedPlace = -1; pickedAch = null; shelfPage = 'shelf'; pickedChange = null; changePage = 0; riddlePage = 0; pickedRiddle = null; forgetSchoolPick(); forgetYearPick(); forgetReservePick();
  collectPage = 'sets'; achPage = 0;
  // where the newest thing not shown yet lies: the book opens there, the new tiles lit (./book-new.ts); the first opening
  // with this takes in all she has quietly
  const things = bookThings(save);
  if (takeIn(save, things)) achGame?.persist();
  const fresh = bookNewState.held ? [] : freshOf(save, things), first = firstOf(fresh);
  freshNow = new Set(fresh.map((x) => x.key));
  bookState.opensOn = first?.key ?? null;
  if (first) {
    tab = first.tab;
    if (first.tab === 'shelf') { const p = first.page as ShelfPage; shelfPage = p; if (p === 'riddles') riddlePage = first.sub ?? 0; if (p === 'changes') changePage = first.sub ?? 0; }
    if (first.tab === 'collect') collectPage = first.page as typeof collectPage;
    if (first.tab === 'ach') achPage = first.sub ?? 0;
  }
  bookState.opened++;
  renderProfile(save);
  // The first opening is the save's (`shelfSeen`): "start again" clears it with everything else.
  if (!save.shelfSeen) { save.shelfSeen = true; bookState.firstSaid = true; sayLine('shelf_first'); } else sayLine(null);
  // opened on the words (they are what is new): the page looked at, as a tap on its tab does
  if (tab === 'words') wordsOpened(save);
}
