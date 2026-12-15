import { HINTS, type HintsChoice, type Save } from '../core/save';
import { ICONS, iconHtml, iconOf, signHtml, type IconName } from './icons';
import { flash, installJuice, middleOf } from './juice';
import { CONTROL_IDS, CONTROL_STEPS, type ControlId, type ControlStep, type Controls } from '../core/tuning';
import type { UpdateInfo, UpdateState } from '../core/update';
import { coverBubble } from './bubble-cover';
import { updateDiag, updateWords } from './update-view';
import { errors, errorsText } from '../core/errlog';
import { persisted } from '../core/persist';
import { fromCode, hasBefore, loadCode, restoreBefore, toCode, type Refusal } from '../core/savecode';
import { HINT, helpsOfWeek } from '../game/helpers';
import type { PackState } from '../game/pack-load';
import { dayKey, lastDays } from '../game/playtime';
import { HELPER_IDS } from '../game/shop';
import { breakMinutes } from '../game/session';
import { stopPoint } from '../game/stops';
import { setWearColor } from '../game/wardrobe';
import { hardest } from '../game/planner';
import { LEVELS, SEASON2_SKILLS, applyBand, isOpen, levelFor, shownSkills, statOf, withinLevels, type SkillId } from '../game/skills';
import { SUBJECTS, type Share } from '../s2/types';
import { actualShares, nextShare, percent, targetShares } from '../s2/shares';
import './parents-s2.css';
import './bubble-en.css';

// The section names the subjects of Season 2 (part P): its texts are here whoever draws it (src/main.ts adds them too;
// a table is added once).
addStrings(parentStrings, false);
import { skillReport } from '../game/answers';
import { riddleRows, type RiddleMark } from '../s3/riddle-log';
import type { BookInfo } from '../game/world';
import { bookView, refreshBookDot, setBookStories, type BookStory } from './book';
import { SUPPLY_LOOK } from './supplies';
import { gateOpens, gateQuestion, type GateQuestion } from './gate';
import { scrollCue } from './scroll-cue';
import { addStrings, isSharedKey, lang, setChildName, t, tf, type Key } from './strings';
import { strings as parentStrings } from '../s2/strings-parents';
import { cheer } from '../game/hero-acts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const el = {
  canvas: $<HTMLCanvasElement>('c'), hud: $('hud'), stars: $('stars'), crystals: $('crystals'), fps: $('fps'),
  bubble: $('bubble'), bubbleText: $('bubbleText'), answers: $('answers'), answersClose: $('answersClose'),
  joy: $('joy'), knob: $('knob'), btnJump: $('btnJump'), btnBoost: $('btnBoost'), btnDown: $('btnDown'), btnAct: $('btnAct'),
  fanfare: $('fanfare'), fanfareTitle: $('fanfareTitle'), fanfareText: $('fanfareText'), fanfareOk: $('fanfareOk'),
  start: $('start'), loading: $('loading'), bar: $('bar'), setup: $('setup'), play: $('play'), restart: $('restart'),
  notice: $('notice'), noticeText: $('noticeText'), retry: $('retry'),
};

/**
 * TECH-07, TECH-08: a message on the start screen in place of the loading bar - this device cannot run the game, or
 * the game did not load. It is for the grown-ups and is text only, never spoken.
 * `onRetry` adds the "try again" button.
 */
export type NoticeKey = 'no_webgl' | 'load_failed' | 'gpu_lost';
let noticeKey: NoticeKey | null = null;
const renderNotice = () => {
  el.noticeText.textContent = noticeKey ? t(noticeKey) : '';
  el.retry.textContent = t(noticeKey === 'gpu_lost' ? 'reload' : 'retry');
};
/** `gpu_lost`: the picture is gone in the middle of the game (src/core/contextloss.ts) - the start screen comes back over it. */
export function showNotice(key: NoticeKey, onRetry?: () => void) {
  noticeKey = key;
  renderNotice();
  el.loading.classList.add('hidden'); el.setup.classList.add('hidden');
  el.retry.classList.toggle('hidden', !onRetry);
  el.retry.onclick = onRetry ?? null;
  el.notice.classList.remove('hidden');
  if (key === 'gpu_lost') el.start.classList.remove('hidden');
}
/** The picture came back after `gpu_lost` was shown over a started game: it goes on, the start screen hidden again. */
export function hideNotice() {
  noticeKey = null;
  el.notice.classList.add('hidden');
  el.start.classList.add('hidden');
}

/** Who speaks, in the bubble's corner: the cat is the drawn one (as at the windows' corners), a resident - the emoji of its face. */
function speakerFace(speaker: string) {
  const f = $('speaker');
  if (speaker === '🐱') f.innerHTML = signHtml('tab-cat', '🐱'); else f.textContent = speaker;
}
let bubbleTimer = 0;
/** The line the bubble shows now (its key and who says it): a new text of the same line does not pop it again. */
let bubbleOf: { key: Key; speaker: string } | null = null;
export function bubble(key: Key | null, holdMs = 0, speaker = '🐱', text?: string) {
  clearTimeout(bubbleTimer);
  if (!key) { el.bubble.classList.add('hidden'); bubbleOf = null; return; }
  // the same line shown, only its text new (a count going up, WORLD-15): the text changes, the bubble does not pop
  const same = !el.bubble.classList.contains('hidden') && bubbleOf?.key === key && bubbleOf.speaker === speaker;
  bubbleOf = { key, speaker };
  speakerFace(speaker);
  el.bubbleText.textContent = text ?? t(key);
  el.bubble.classList.remove('hidden');
  if (!same) { el.bubble.style.animation = 'none'; void el.bubble.offsetWidth; el.bubble.style.animation = ''; }
  if (holdMs) bubbleTimer = window.setTimeout(() => el.bubble.classList.add('hidden'), holdMs);
}
/**
 * A line in English, no key of the table (Pip, Season 2: src/game/speech.ts `english`): the English as it is said, its
 * translation in the language of the game small under it. It pops as a new line always; `bubble` gives the text back.
 */
export function bubbleEnglish(text: string, translation: string, holdMs = 0, speaker = '🐦') {
  clearTimeout(bubbleTimer);
  bubbleOf = null;
  speakerFace(speaker);
  el.bubbleText.textContent = text;
  const small = document.createElement('small');
  small.className = 'bubble-en';
  small.textContent = translation;
  el.bubbleText.appendChild(small);
  el.bubble.classList.remove('hidden');
  el.bubble.style.animation = 'none'; void el.bubble.offsetWidth; el.bubble.style.animation = '';
  if (holdMs) bubbleTimer = window.setTimeout(() => el.bubble.classList.add('hidden'), holdMs);
}

/** The icon of a counter (the world's: the hub counts artifacts, not the shards of a world). */
export function setCounterIcon(which: 'stars' | 'crystals', icon: string) {
  const span = el[which].parentElement?.querySelector('span');
  if (!span || iconOf(span) === icon) return;
  // a sign (src/ui/icons.ts): drawn when it is one the menus have a picture of (the shard 💎), else its emoji (🌳 🌱)
  const named = (Object.keys(ICONS) as IconName[]).find((n) => ICONS[n] === icon);
  span.outerHTML = named ? iconHtml(named) : signHtml(`counter-${which}`, icon);
  fitBubble();
}

/** px between the right edge of the counters and the bubble (src/style.css #bubble: --hud). */
export const HUD_GAP = 6;
/**
 * The bubble keeps clear of the counters as they are now: the stylesheet reserves room for a star count of three
 * digits, a child with a thousand stars or more has a wider row - the bubble moves right by what it grew (never left
 * of the stylesheet's room). The layout width is read, not the box on the screen: a counter's bump scales it a moment.
 */
export function fitBubble() {
  const w = el.hud.offsetWidth;
  if (w <= 0) return;                                  // hidden: measured again once a counter changes
  el.bubble.style.setProperty('--hud', `max(268px + max(12px, env(safe-area-inset-left)), ${el.hud.offsetLeft + w + HUD_GAP}px)`);
}

/** The star count was shown once (the first number set is the save's, not stars won). */
let starsShown = false;
export function setCounter(which: 'stars' | 'crystals', text: string) {
  const node = el[which];
  if (node.textContent === text) return;
  const before = Number(node.textContent);
  node.textContent = text;
  // stars won: a flash at the counter (src/ui/juice.ts)
  if (which === 'stars') { if (starsShown && Number(text) > before) flash(...middleOf(node.parentElement!)); starsShown = true; }
  fitBubble();
  const pill = node.parentElement!;
  pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
}

/** The number buttons of a task in the world, with a close button of their own (it lies outside the list of numbers). */
export function showAnswers(max: number, onPick: (n: number, btn: HTMLButtonElement) => void, onClose: () => void) {
  el.answers.innerHTML = '';
  for (let n = 1; n <= max; n++) {
    const b = document.createElement('button');
    b.textContent = String(n);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); onPick(n, b); });
    el.answers.appendChild(b);
  }
  el.answersClose.onclick = onClose;
  el.answers.classList.remove('hidden'); el.answersClose.classList.remove('hidden');
}
export const hideAnswers = () => { el.answers.classList.add('hidden'); el.answersClose.classList.add('hidden'); };
/**
 * The close button alone, for a task in the world that is answered by taps on the world itself (PLAY-02: every task
 * can be closed). `hideAnswers` hides it again.
 */
export function showClose(onClose: () => void) {
  el.answersClose.onclick = onClose;
  el.answersClose.classList.remove('hidden');
}

export function setAct(label: Key | null) {
  el.btnAct.classList.toggle('hidden', !label);
  if (label) el.btnAct.textContent = t(label);
}

export function fanfare(title: Key, text: string, gemColor = '#7fe3ff'): Promise<void> {
  el.fanfareTitle.textContent = t(title);
  el.fanfareText.textContent = text;
  (el.fanfare.querySelector('.gem') as HTMLElement).style.filter = `drop-shadow(0 0 22px ${gemColor})`;
  el.fanfareOk.textContent = t('ok');
  el.fanfare.classList.remove('hidden');
  return new Promise((res) => { el.fanfareOk.onclick = () => { el.fanfare.classList.add('hidden'); res(); }; });
}

/** The free colours of the dress and the hair (R15): the start screen and the shop's fitting room (src/ui/shop.ts) show them. */
/** TECH-13: the state of a new version for the version line of the parents' section (src/core/update.ts). */
let updateState: UpdateState = 'none';
const UPDATE_WORD: Record<Exclude<UpdateState, 'none'>, Key> = { downloading: 'p_upd_loading', ready: 'p_upd_ready', differs: 'p_upd_differs' };
const updateWord = (s: UpdateState) => (s === 'none' ? '' : ` · ${t(UPDATE_WORD[s])}`);
export function showUpdate(s: UpdateState) {
  updateState = s;
  const e = document.getElementById('pUpdate');
  if (e) { e.dataset.state = s; e.textContent = updateWord(s); }
}
/**
 * The grown-up's button of the update (TECH-13, the customer's word of 2026-12-01): what the updater knows
 * (src/core/update.ts `UpdateInfo`) and what the button does with it - both come from the launch (src/main.ts). The
 * button that opens the view stands in the title's line of the section; the view itself is drawn by `initBook`.
 */
let updateInfo: UpdateInfo | null = null;
let updateDo: { check(): unknown; apply(): void } | null = null;
let drawUpdate: (() => void) | null = null;
export function bindUpdate(h: { check(): unknown; apply(): void }) { updateDo = h; }
export function showUpdateInfo(i: UpdateInfo) {
  updateInfo = i;
  const b = document.getElementById('pUpd');
  if (b) b.dataset.due = updateWords(i).due ? '1' : '0';
  // the view is open: its words follow what the updater learns
  if (document.getElementById('pUpdSay')) drawUpdate?.();
}

/**
 * LEARN-33: the pack of the logic tasks, brought apart from the installation (src/game/pack-load.ts) - whether it is
 * on the device, for the parents' section. Read when the section is drawn; before the game hands it in, no line.
 */
let packState: (() => PackState) | null = null;
export function showPack(read: () => PackState) { packState = read; }

// (a colour is kept in the save as its own text, not as a place in a list: a colour added here leaves every save as it was;
// white, red and a purple of the hair - the customer 2026-12-08 «ок, берем все»)
export const DRESS = ['#ff7eb6', '#b388ff', '#5cc8ff', '#ffd54f', '#6ee7a8', '#ffffff', '#ff5a5f'];
export const HAIR = ['#8a5a3a', '#f5d16b', '#3b2a3a', '#ff8a5c', '#ff9ed2', '#9b6bd6'];

/** The new heroine's name as the lines call her (the vocative of «Ліра»): «Привіт, Ліро!» (src/ui/strings.ts `{, name}`). */
export const HERO_VOC = 'Ліро';

export function initStart(sel: Pick<Save, 'dress' | 'hair' | 'name' | 'wardrobe'>, hasSave: boolean, onChange: () => void) {
  installJuice();
  const applyText = () => {
    $('title').textContent = t('title'); $('subtitle').textContent = t('subtitle');
    $('loadingText').textContent = t('loading'); $('lblDress').innerHTML = `<i>👗</i>${t('dress')}`;
    $('lblName').textContent = t('name'); $<HTMLInputElement>('name').placeholder = t('namePh'); $('lblHair').innerHTML = `<i>💇‍♀️</i>${t('hair')}`; $('lblLooks').innerHTML = `<i>✨</i>${t('looks')}`;
    el.play.textContent = hasSave ? t('cont') : t('play'); el.restart.textContent = t('again');
    renderNotice();
  };
  applyText();
  const name = $<HTMLInputElement>('name');
  // the heroine has her own name, Ліра (the customer's word of 2026-12-12: «ок, верни Лира»): nothing is asked, the
  // lines call her by it; the save's own name stays where it is, unread
  name.closest('.row')?.classList.add('hidden');
  setChildName(HERO_VOC);
  const fill = (id: string, colors: string[], key: 'dress' | 'hair') => {
    const box = $(id);
    for (const c of colors) {
      const b = document.createElement('button');
      b.style.background = c; b.dataset.color = c;
      b.classList.toggle('sel', sel[key] === c);
      b.addEventListener('click', () => {
        sel[key] = c;
        setWearColor(sel, key === 'dress' ? 'cut' : 'hair', c);   // the new heroine is painted from her wardrobe
        box.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
        onChange(); cheer();   // her nod at the choice (src/game/hero-acts.ts)
      });
      box.appendChild(b);
    }
  };
  fill('dress', DRESS, 'dress'); fill('hair', HAIR, 'hair');
  el.restart.classList.toggle('hidden', !hasSave);
}

/**
 * The level a skill's button of the parents' section fixes next (LEARN-15): automatic (0), then the skill's own levels
 * from its lowest to 5 (`LEVELS`: the composition of a number has 3 to 5), then automatic again. A level fixed outside
 * the skill's own (one level for every skill of an older save) steps on from the level it plays as.
 */
export function nextFixed(skill: SkillId, fixed: number) {
  const [min, max] = LEVELS[skill];
  if (!(fixed > 0)) return min;
  const now = withinLevels(skill, fixed);
  return now >= max ? 0 : now + 1;
}

/** The order the quality button of the parents' section steps through: automatic (null), then high to plain. */
const QUALITY_STEPS: Save['pinTier'][] = [null, 2, 1, 0];
/** The order the break button of the parents' section steps through (PLAY-20, R33): 10, 15, 20, 30 minutes, then off. */
export const BREAK_STEPS = [10, 15, 20, 30, 0] as const;
/** The break the parents' section shows for the save, and the one its button sets next. */
export const breakLabel = (m: number): Key => (m === 0 ? 'br_off' : (`br${m}` as Key));
export const nextBreak = (m: number): number => BREAK_STEPS[(BREAK_STEPS.indexOf(m as (typeof BREAK_STEPS)[number]) + 1) % BREAK_STEPS.length];

/**
 * Collection book + the parents' section behind an "adult" gate. The book shows what the world gives (`book`): its parts,
 * got or not, then its lines of figures; the profile around them (the shelf, secrets, pets, achievements) is src/ui/book.ts.
 */
export function initBook(save: Save, book: BookInfo, on: {
  change(): void; controls?(): void; reset(): void; open(isOpen: boolean): void; shop(): void; stories?(): readonly BookStory[];
}) {
  const bookCard = $('book'), parents = $('parents');
  const show = (node: HTMLElement, v: boolean) => { node.classList.toggle('hidden', !v); coverBubble('card', v); on.open(v); };
  const renderBook = () => {
    $('colTitle').textContent = t('col_title'); $('bookClose').setAttribute('aria-label', t('close')); $('btnParents').textContent = t('parents');
    // the deal of the day not taken yet: a mark on the button (src/game/deal.ts)
    $('btnShop').innerHTML = `${iconHtml('shop')} ${t('shop')}`;
    $('shards').innerHTML = '';
    for (const p of book.parts()) {
      const d = document.createElement('div');
      d.className = 'shard' + (p.got ? ' got' : '');
      d.style.setProperty('--c', p.color);
      d.innerHTML = `<div class="gem"></div>${p.icon}`;
      $('shards').appendChild(d);
    }
    $('colStats').innerHTML = book.stats().map((s) => `<div>${s.icon} ${t(s.label)}: ${s.value}</div>`).join('');
  };
  // The profile (PLAY-07, PLAY-09, src/ui/book.ts): the heroine close up, the shelf, the secrets, the pets, the achievements.
  // the seen cut-scenes of the world (WORLD-13): the profile shows them again; a tap closes the book and plays one
  if (on.stories) setBookStories(on.stories, () => { bookView(false, save); show(bookCard, false); });
  $('btnBook').addEventListener('click', () => { renderBook(); bookView(true, save); show(bookCard, true); });
  $('bookClose').addEventListener('click', () => { bookView(false, save); show(bookCard, false); void stopPoint('book'); });
  // the dot of the button of the book: something it holds is not shown yet (src/ui/book-new.ts) - read again every two
  // seconds of the clock (a find, an achievement, a pet come from all over the game; reading is cheap)
  setInterval(() => { if (bookCard.classList.contains('hidden')) refreshBookDot(save); }, 2000); /* clock: ui-poll */
  // The shop and the fitting room (PLAY-04, PLAY-05): a screen of its own over the game, which stays paused.
  $('btnShop').addEventListener('click', () => { bookView(false, save); bookCard.classList.add('hidden'); coverBubble('card', false); on.shop(); });

  const gateA = $<HTMLInputElement>('gateA');
  // A skill's row (PLAY-15): its level - the fixed one, or "auto" and the adaptive one -, its tasks, the share of clean
  // solves. The level is also the button that fixes it (LEARN-15): one per skill, nine rows of five buttons would not fit.
  const skillRow = (k: SkillId) => {
    const s = statOf(save, k), pinned = (save.fixed[k] ?? 0) > 0;     // a late skill has no counters in the save before its first task
    return `<tr><td>${t(('sk_' + k) as Key)}</td><td><button class="pfix${pinned ? ' sel' : ''}" data-fix="${k}">${pinned ? '' : t('d0') + ' '}${levelFor(save, k)}</button></td>`
      + `<td>${s.tasks}</td><td>${s.tasks ? Math.round((s.first / s.tasks) * 100) + '%' : '–'}</td></tr>`;
  };
  // Two tables of the same columns (five skills and four): side by side on a phone held sideways, one under the other upright.
  const skillTable = (ks: readonly SkillId[]) => `<table class="ptab"><tr><th>${t('p_skill')}</th><th>${t('p_level')}</th><th>${t('p_tasks')}</th><th>${t('p_first')}</th></tr>${ks.map(skillRow).join('')}</table>`;
  // The logic tasks of the pack (LEARN-33): here, being brought, or not yet - a few words at the end of the helpers'
  // line: a line of its own made the section scroll on a computer's screen (1280x720, by 10 px).
  const packLine = () => {
    if (!packState) return '';
    const s = packState();
    return `<span id="pPack" data-state="${s}"> · ${t('p_pack')}: ${t(`p_pack_${s}`)}</span>`;
  };
  // The free hints and the helpers of a task taken in the last seven days (src/game/helpers.ts): the parents see how
  // often she leans on them. Under the version, in the corner it stands in: a line of the section's own would push it past a phone's window.
  const helpsWords = () => {
    const n = helpsOfWeek(save);
    return `${t('p_helps')}: 💡 ${n[HINT]} · ${HELPER_IDS.map((id) => `${SUPPLY_LOOK[id].icon} ${n[id]}`).join(' · ')}`;
  };
  const helpsTitle = () => [t('p_hint'), ...HELPER_IDS.map((id) => t(`supn_${id}` as Key))].join(', ');
  const helpsLine = () => `<div id="pHelps" title="${helpsTitle()}">${helpsWords()}${packLine()}</div>`;
  // The minutes of the last seven days (R33), today last; for the grown-ups only, nothing of it reaches the child.
  // A week without play says its sum too ("0 min"), not a sentence: the sentence took a second line on a phone, in
  // Russian in every font, and the section of a phone has no line to spare (2026-12-02).
  const timeBlock = () => {
    const days = lastDays(save), total = days.reduce((n, d) => n + d.minutes, 0);
    return `<div class="ptime"><div class="phead"><b>${t('p_time')}</b> · ${t('p_total')}: ${tf('p_min', { n: total })}</div>`
      // (the unit of a day's chip is a part of its own: a phone shows the figure alone - "130 min" in a chip a seventh
      // of the line wide took a third line in most fonts; the head of the block says the unit)
      + `<div class="pdays">${days.map((d) => `<span><b>${t(`p_wd${d.weekday}` as Key)}</b>${d.minutes}<i class="pu">${tf('p_min', { n: '' })}</i></span>`).join('')}</div></div>`;
  };
  // The five hardest examples (PLAY-15, LEARN-11), in numbers ("8 + 5"), the most mistakes first; none yet - a line says so.
  const hardBlock = () => {
    const list = hardest(save);
    return `<p id="pHard" class="pnote phard"><b>${t('p_hard')}</b> · ${list.length ? list.join(' · ') : t('p_hard_none')}</p>`;
  };

  // TECH-13: a new version that downloads or waits for the next launch (src/core/update.ts) - a word for the grown-ups.
  const updateLine = () => `<span id="pUpdate" data-state="${updateState}">${updateWord(updateState)}</span>`;
  // The button that opens the view "update": in the title's line, where every layout of the section has room (the
  // section itself has none: a phone fills it to the last line) - beside the title's words, in one row with them that
  // the browser lays out (the mark `upd` on the title; src/style.css), so nothing in that line lies over it whatever
  // the width of the words in the font of the device. Only in the section's first view, and only where a new version
  // can be asked for at all (no service worker on the development server - no button).
  // the version's corner goes with the update's button: it stands in the title's line of the card (below), not in the body
  const dropUpdateButton = () => { document.getElementById('pUpd')?.remove(); $('pTitle').classList.remove('upd'); document.querySelector('#parents .sheet > #pVersion')?.remove(); };
  // (Without service workers nothing can be asked for, but the button stays: on a phone held upright its view is
  // where the version and the state of the logic tasks are read - the first view has no room for them there.)
  const updateButton = () => {
    dropUpdateButton();
    const b = document.createElement('button');
    b.id = 'pUpd'; b.textContent = '↻'; b.title = t('p_upd_title'); b.setAttribute('aria-label', t('p_upd_title'));
    b.dataset.due = updateInfo?.can && updateWords(updateInfo).due ? '1' : '0';
    b.addEventListener('click', () => { renderUpdate(); if (updateInfo?.can) void updateDo?.check(); });
    $('pTitle').appendChild(b);
    $('pTitle').classList.add('upd');
  };
  // another view took the section's place: the button of the first view goes with it
  new MutationObserver(() => { if (!$('pBody').querySelector(':scope > .pleft > .pskills')) { dropUpdateButton(); dropLowButtons(); } }).observe($('pBody'), { childList: true });
  // "Subjects" and "reset" once more, in the row of "close" - where a phone held upright shows them, one row the
  // browser lays out: [subjects][close][reset] (style.css; every other layout shows the two of the section itself).
  // The lower part of that phone's section stood on places given in pixels - "subjects" in a corner of the card, the
  // version in the other, over the row of buttons - and text lay over text in every font (2026-12-02).
  const closeRow = $('parentsClose').parentElement!;
  const dropLowButtons = () => { closeRow.querySelectorAll('.plow').forEach((b) => b.remove()); closeRow.classList.remove('low', 'armed'); };
  const lowButtons = () => {
    dropLowButtons();
    const make = (id: string, cls: string, key: Key) => { const b = document.createElement('button'); b.id = id; b.className = `plow ${cls}`; b.textContent = t(key); return b; };
    const subj = make('pSubjLow', 'psubjbtn', 'p2_subj' as Key), reset = make('pResetLow', 'presetbtn', 'p_reset');
    closeRow.insertBefore(subj, $('parentsClose')); closeRow.appendChild(reset); closeRow.classList.add('low');
    subj.addEventListener('click', renderSubjects);
    return reset;
  };
  // The view "update": the version, what the game knows of a new one and when it last asked, one button - "check" or,
  // when a new version can be switched on, "update now" (the game stored first) - and the line of diagnosis.
  // Its first line is the build - the day, the commit, whether the logic tasks are on the device: on a phone held
  // upright this is where they are read (the corner of the first view lay over its buttons there, 2026-12-02).
  const renderUpdate = () => {
    // the version's corner of the first view leaves at once: this view says the version itself (the observer below is later)
    document.querySelector('#parents .sheet > #pVersion')?.remove();
    const i = updateInfo;
    const head = `<p class="pupd-ver"><b>${t('p_upd_title')}</b> · ${t('p_version')}: <span id="pUpdBuilt">${__BUILD_DATE__}</span> · <span id="pUpdCommit">${__BUILD_COMMIT__}</span>${packLine().replace('id="pPack"', 'id="pUpdPack"')}</p>`;
    // the save kept by the browser (src/core/persist.ts), read as the view opens; the journal of errors behind its button
    const safe = `<p id="pSafe" class="pnote">${tf('p_safe', { v: '…' })}</p>`;
    const foot = (note: string) => `<div class="pcfoot">${note}<button id="pErrOpen">${tf('p_err_open', { n: errors().length })}</button><button id="pUpdBack">${t('p_code_back')}</button></div>`;
    const tail = () => {
      $('pErrOpen').addEventListener('click', renderErrors);
      void persisted().then((v) => { const p = document.getElementById('pSafe'); if (p) { p.textContent = tf('p_safe', { v: t(v === null ? 'p_safe_unknown' : v ? 'p_safe_yes' : 'p_safe_no') }); p.dataset.safe = String(v); } });
    };
    if (!i?.can) {
      $('pBody').innerHTML = `<div class="pupdv">${head}${safe}${foot('')}</div>`;
      $('pUpdBack').addEventListener('click', renderParents);
      tail();
      return;
    }
    const w = updateWords(i);
    $('pBody').innerHTML = `<div class="pupdv">${head}
      <p id="pUpdSay" data-state="${i.state}" data-result="${i.last?.result ?? ''}" data-checking="${i.checking ? 1 : 0}">${w.say}</p>
      <button id="pUpdDo" data-action="${w.action}"${w.enabled ? '' : ' disabled'}>${w.label}</button>
      <p id="pUpdDiag" class="pnote">${updateDiag(i, __BUILD_COMMIT__).join('<br>')}</p>${safe}
      ${foot(`<p class="pnote">${t('p_upd_note')}</p>`)}</div>`;
    tail();
    $('pUpdDo').addEventListener('click', () => {
      if (w.action === 'check') { void updateDo?.check(); return; }
      on.change();                                  // the game is stored before the page goes
      updateDo?.apply();
    });
    $('pUpdBack').addEventListener('click', renderParents);
  };
  drawUpdate = renderUpdate;
  // The journal of errors (src/core/errlog.ts; the customer's «оптимизацию сейчас», 2026-12-08): the errors the page did
  // not catch, newest first, in a scroll area; «Скопіювати» puts their text on the clipboard for the parent to send.
  const renderErrors = () => {
    const text = errorsText();
    $('pBody').innerHTML = `<div class="perr"><div id="pErrList" class="perr-list scroll-area">${text ? `<pre>${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!))}</pre>` : `<p class="pnote">${t('p_err_none')}</p>`}</div>
      <div class="pcfoot"><p id="pErrMsg" class="pnote" role="status">${t('p_err_note')}</p>${text ? `<button id="pErrCopy">${t('p_err_copy')}</button>` : ''}<button id="pErrBack">${t('p_code_back')}</button></div></div>`;
    document.getElementById('pErrCopy')?.addEventListener('click', async () => {
      const m = $('pErrMsg');
      try { await navigator.clipboard.writeText(text); m.textContent = t('p_err_copied'); } catch { m.textContent = t('p_code_select'); }
    });
    $('pErrBack').addEventListener('click', renderUpdate);
    scrollCue(document.getElementById('pErrList'));
  };
  const renderParents = () => {
    updateButton();
    // the skills of Season 2 have their rows in the view of the subjects (renderSubjects): a phone held sideways has no room
    const first = shownSkills(save).filter((k) => !SEASON2_SKILLS.includes(k));
    // a list of any length (PLAY-67): the tables in an area that scrolls inside the card, their header rows standing;
    // the views' buttons under it and everything else stay on the screen. Half of the skills in each table.
    const half = Math.ceil(first.length / 2);
    $('pBody').innerHTML = `<div class="pleft"><div id="pSkills" class="pskills scroll-area">${skillTable(first.slice(0, half))}<div class="pcol">${skillTable(first.slice(half))}</div></div><div class="prow pcoderow"><button id="pRep" class="prepbtn">${t('p_rep')}</button><button id="pCode" class="pcodebtn">${t('p_code')}</button><button id="pCtl" class="pctlbtn">${t('p_ctl')}</button><button id="pWorlds" class="pworldsbtn">${t('p_worlds')}</button><button id="pSubj" class="psubjbtn">${t('p2_subj')}</button></div></div>
      <div class="pside"><div class="pinfo">${timeBlock()}<p class="pnote"><b>${t('p_fix')}</b> · ${t('p_fix_note')}</p>
      ${hardBlock()}</div>
      <div class="pset"><div class="prow"><span>${t('p_quality')}</span><button id="pQuality" class="${save.pinTier === null ? '' : 'sel'}">${t(save.pinTier === null ? 'd0' : `q${save.pinTier}`)}</button></div>
      <div class="prow pbreak" title="${t('p_break_hint')}"><span>${t('p_break')}</span><button id="pBreak" class="${breakMinutes(save) === 0 ? '' : 'sel'}">${t(breakLabel(breakMinutes(save)))}</button></div>
      <div class="prow pvol">${(['music', 'sfx', 'voice'] as const).map((v) => `<label><span>${t(('p_' + v) as Key)}</span><input type="range" min="0" max="1" step="0.05" value="${save.vol[v]}" data-v="${v}"></label>`).join('')}</div>
      <div class="prow preset"><button id="pRepUp" class="prepbtn">${t('p_rep')}</button><button id="pCodeUp" class="pcodebtn">${t('p_code')}</button><button id="pCtlUp" class="pctlbtn">${t('p_ctl')}</button><button id="pWorldsUp" class="pworldsbtn">${t('p_worlds')}</button><button id="pSubjUp" class="psubjbtn">${t('p2_subj')}</button><button id="pReset">${t('p_reset')}</button></div>
      <div id="pVersion"><span class="pvl">${t('p_version')}: </span><span id="pBuilt">${__BUILD_DATE__}</span> · <span id="pCommit">${__BUILD_COMMIT__}</span>${updateLine()}${helpsLine()}</div></div></div>`;
    $('pBody').querySelectorAll<HTMLElement>('[data-fix]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.fix as SkillId;
      save.fixed[k] = nextFixed(k, save.fixed[k] ?? 0); on.change(); renderParents();
    }));
    // Graphics quality (TECH-04): one button that steps through automatic, high, medium, plain - four buttons would not
    // fit the phone held sideways. A pinned tier applies at once and the game no longer lowers it by itself.
    $('pQuality').addEventListener('click', () => { save.pinTier = QUALITY_STEPS[(QUALITY_STEPS.indexOf(save.pinTier) + 1) % QUALITY_STEPS.length]; on.change(); renderParents(); });
    // The break (PLAY-20, R33): one button like the quality's - five buttons would not fit the phone held sideways.
    $('pBreak').addEventListener('click', () => { save.breakMin = nextBreak(breakMinutes(save)); on.change(); renderParents(); });
    $('pBody').querySelectorAll<HTMLInputElement>('[data-v]').forEach((r) => r.addEventListener('input', () => { save.vol[r.dataset.v as 'music'] = Number(r.value); on.change(); }));
    // "reset" is two buttons, one of them shown (the section's own; the one in the row of "close" on a phone held upright).
    const resets = [$('pReset'), lowButtons()]; let armed = false;
    // Asked a second time, the button says so in more words: its line is told (`armed`), so that a narrow layout can give
    // the question the room it needs (style.css: a phone held upright).
    for (const reset of resets) reset.addEventListener('click', () => {
      if (armed) { on.reset(); return; }
      armed = true;
      for (const r of resets) { r.textContent = t('p_reset_sure'); r.parentElement?.classList.add('armed'); }
    });
    // One "move the game" button is shown: under the second table, or beside "reset" on a phone held upright (style.css).
    $('pBody').querySelectorAll('.pcodebtn').forEach((b) => b.addEventListener('click', renderCode));
    $('pBody').querySelectorAll('.pctlbtn').forEach((b) => b.addEventListener('click', renderControls));
    $('pBody').querySelectorAll('.pworldsbtn').forEach((b) => b.addEventListener('click', renderWorlds));
    $('pBody').querySelectorAll('.prepbtn').forEach((b) => b.addEventListener('click', renderReport));
    scrollCue(document.getElementById('pSkills'));
    // The version's corner is a cell of the card's grid, in the title's line (style.css), not a box laid over the body
    // (PLAY-67): its lines grow that line, never over the tables - which now start at the top of the body.
    const corner = document.getElementById('pVersion');
    if (corner) { document.querySelector('#parents .sheet > #pVersion')?.remove(); $('pTitle').after(corner); }
    $('pBody').querySelectorAll('.psubjbtn').forEach((b) => b.addEventListener('click', renderSubjects));
  };
  // The subjects of Season 2 (part P, layout §4.4, R07, R09): a view of its own in place of the section, like the
  // controls'. A row a subject: its button "less / as it is / more" (x0.5 / x1 / x1.5, src/s2/shares.ts), the share the
  // game aims at after the steps are brought to a whole, and the share of the last 20 tasks. English on or off: off, its
  // share is 0 (Pip leaving and the golden stars are parts G and I; the section only writes `save.english`). Beside them
  // the skills of Season 2, the rows of the main tables: reading English only once it is open (`isOpen`).
  const shareLabel = (s: Share): Key => (s === 0.5 ? 'p2_less' : s === 1.5 ? 'p2_more' : 'p2_same');
  // «Рахунок у межах: 10 / 20» (LEARN-43; the customer's word of 2026-12-06: «11 - ок»): the numbers the child's class counts
  // within, under the skills of Season 2 - a setting of the subjects, its button the band chosen
  const bandRow = () => `<div class="prow pband"><span>${t('p2_band')}</span><button id="pBand" class="${save.band ? 'sel' : ''}" data-band="${save.band ?? ''}">`
    + `${t(save.band === 10 ? 'p2_band_10' : save.band === 20 ? 'p2_band_20' : 'p2_band_none')}</button></div>`;
  const renderSubjects = () => {
    const aim = targetShares(save), now = actualShares(save.recent);
    const rows = SUBJECTS.map((k) => {
      const off = k === 'en' && !save.english, s = save.shares[k] ?? 1;
      return `<tr data-subject="${k}"><td>${t(`p2_${k}` as Key)}</td><td><button class="pshare${s === 1 ? '' : ' sel'}" data-share="${k}"${off ? ' disabled' : ''}>${t(shareLabel(s))}</button></td>`
        + `<td class="paim">${percent(aim[k])}</td><td>${save.recent.length ? percent(now[k]) : '–'}</td></tr>`;
    }).join('');
    const skills = SEASON2_SKILLS.filter((k) => isOpen(save, k));
    // the subjects and English on or off in one column, the skills of Season 2 in the other: a phone held sideways has
    // the height of five rows
    $('pBody').innerHTML = `<div class="psubj"><div class="pcol"><table class="ptab"><tr><th>${t('p2_subject')}</th><th>${t('p2_share')}</th><th>${t('p2_target')}</th><th>${t('p2_now')}</th></tr>${rows}</table></div>
      <div class="pright"><div id="pSubjSkills" class="scroll-area">${skillTable(skills)}</div>${bandRow()}<div class="prow pen"><span>${t('p2_english')}</span><button id="pEnglish" class="${save.english ? 'sel' : ''}">${t(save.english ? 'p2_on' : 'p2_off')}</button></div></div>
      <div class="pcfoot"><p class="pnote">${t('p2_note')}</p><button id="pSubjBack">${t('p_code_back')}</button></div></div>`;
    // the skills of Season 2 are a list that grows (PLAY-67): it scrolls inside its column, a setting of the subjects
    // stands under it (.pright)
    scrollCue(document.getElementById('pSubjSkills'));
    $('pBody').querySelectorAll<HTMLElement>('[data-share]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.share as (typeof SUBJECTS)[number];
      save.shares[k] = nextShare(save.shares[k] ?? 1); on.change(); renderSubjects();
    }));
    $('pBody').querySelectorAll<HTMLElement>('[data-fix]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.fix as SkillId;
      save.fixed[k] = nextFixed(k, save.fixed[k] ?? 0); on.change(); renderSubjects();
    }));
    $('pEnglish').addEventListener('click', () => { save.english = !save.english; on.change(); renderSubjects(); });
    // the band of the numbers: not chosen - within 10 - within 20 - within 10 ...; each choice lifts the numerical skills once,
    // lowers none and fixes none (src/game/skills.ts applyBand)
    $('pBand').addEventListener('click', () => { applyBand(save, save.band === 10 ? 20 : 10); on.change(); renderSubjects(); });
    $('pSubjBack').addEventListener('click', renderParents);
  };
  // The report (the customer's word of 2026-11-26, src/game/answers.ts): a view of its own in place of the section, like
  // the controls' - a row a skill: its last answers as dots (green at the first try), how many of them right, the mean
  // time, this week against the one before, the kinds hard now. A skill with no answer yet says so in one line.
  const typeName = (type: string) => { const k = `ty_${type}`; return isSharedKey(k) ? t(k) : t('p_rep_world'); };
  // the cat's advice of today at the board (src/game/homework.ts) by its skill's name - the adult sees what she was
  // advised and whether it is done; read from the save only, the report advises nothing itself
  const adviceMark = (k: SkillId) => {
    const today = dayKey(new Date()), a = save.homework?.advice;
    if (a?.day !== today || a.skill !== k) return '';
    return ` <span class="prep-advice">🐱 ${t('p_rep_advice')}${save.homework?.done === today ? ` — ${t('p_rep_advice_done')} ✅` : ''}</span>`;
  };
  const reportRow = (k: SkillId) => {
    const r = skillReport(save, k), name = t(('sk_' + k) as Key) + adviceMark(k);
    if (!r.last.length) return `<div class="prep-row" data-skill="${k}"><b>${name}</b><span class="prep-none">${t('p_rep_none')}</span></div>`;
    const dots = r.last.map((ok) => `<i class="${ok ? 'ok' : ''}"></i>`).join('');
    const trend = r.week.trend ? `<span class="prep-trend ${r.week.trend}">${t(`p_rep_${r.week.trend}` as Key)}</span>` : '';
    const hard = r.hard.length ? `<span class="prep-hard">${t('p_rep_hard')}: ${r.hard.map(typeName).join(', ')}</span>` : '';
    // the time of the answers (LEARN-15, src/game/answers.ts): the mean, then how many of the last were right but long
    // (no level for them) and how many out of the measure - so the rule can be checked by playing
    const pace = [r.meanMs === null ? '' : tf('p_rep_sec', { n: Math.max(1, Math.round(r.meanMs / 1000)) }),
      r.slow ? tf('p_rep_slow', { n: r.slow }) : '', r.away ? tf('p_rep_away', { n: r.away }) : ''].filter(Boolean).join(' · ');
    return `<div class="prep-row" data-skill="${k}"><b>${name}</b><span class="prep-dots">${dots}</span>`
      + `<span class="prep-n">${tf('p_rep_of', { n: r.right, of: r.last.length })}</span>`
      + `<span class="prep-ms" data-slow="${r.slow}" data-away="${r.away}">${pace}</span>${trend}${hard}</div>`;
  };
  // The stories of the funny word problems (LEARN-41, src/s3/riddle-log.ts; the customer's word of 2026-12-06: «строка об
  // историях в отчёте родителей — делать»): the last five by their first words, each with how it ended, right under
  // «Задачі» - the parent sees which stories she leaves, and strikes them out by that. A cell of the list of its own,
  // not a row of a skill.
  const markOf = (m: RiddleMark) => (m === 'first' ? t('p_rep_tale_first') : m === 'closed' ? t('p_rep_tale_closed') : tf('p_rep_tale_try', { n: m.try }));
  const talesCell = () => {
    const rows = riddleRows(save, lang);
    if (!rows.length) return '';
    return `<div class="prep-tales"><b>${t('p_rep_tales')}</b>${rows.map((r) => `<span class="prep-tale${r.mark === 'closed' ? ' closed' : ''}" `
      + `data-tale="${r.id}" data-mark="${typeof r.mark === 'string' ? r.mark : r.mark.try}">${r.title} — ${markOf(r.mark)}</span>`).join('')}</div>`;
  };
  const reportCells = () => {
    const skills = shownSkills(save), tales = talesCell();
    return skills.map((k) => reportRow(k) + (k === 'problems' ? tales : '')).join('') + (skills.includes('problems') ? '' : tales);
  };
  const renderReport = () => {
    $('pBody').innerHTML = `<div class="prep"><div id="pRepList" class="prep-list scroll-area">${reportCells()}</div>
      <div class="pcfoot"><p class="pnote">${t('p_rep_note')}<span id="pRepHelps" title="${helpsTitle()}"> ${helpsWords()}.</span></p><button id="pRepBack">${t('p_code_back')}</button></div></div>`;
    $('pRepBack').addEventListener('click', renderParents);
    scrollCue(document.getElementById('pRepList'));
  };
  // The save as a code (PLAY-16): a view of its own in place of the section - the section has no room for two fields.
  // The code is made and copied at the adult's tap only; a pasted one is checked at the first tap of "load", written
  // at the second (the save it replaces kept: src/core/savecode.ts), then the page is reloaded and loadSave reads it.
  // The controls (PLAY-22): a view of its own in place of the section, like the code's - four lines of three buttons each
  // do not fit beside the tables. A tap applies the step at once and writes the save; "normal" is the game's own numbers.
  const renderControls = () => {
    const c = save.controls ?? {};
    const step = (id: ControlId) => (c[id] && CONTROL_STEPS.includes(c[id]) ? c[id] : 'normal');
    $('pBody').innerHTML = `<div class="pctl">${CONTROL_IDS.map((id) => `<div class="prow"><span>${t(`p_ctl_${id}` as Key)}</span>${CONTROL_STEPS.map((k) =>
      `<button data-ctl="${id}" data-step="${k}" class="${step(id) === k ? 'sel' : ''}">${t(`p_ctl_${id}_${k}` as Key)}</button>`).join('')}</div>`).join('')}
      <div class="prow"><span>${t('p_hints')}</span>${HINTS.map((k) => `<button data-hints="${k}" class="${(save.hints ?? 'world') === k ? 'sel' : ''}">${t(`p_hints_${k}` as Key)}</button>`).join('')}</div>
      <div class="pcfoot"><p class="pnote">${t('p_ctl_note')}</p><button id="pCtlBack">${t('p_code_back')}</button></div></div>`;
    $('pBody').querySelectorAll<HTMLElement>('[data-ctl]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.ctl as ControlId, k = b.dataset.step as ControlStep;
      const next: Controls = { ...(save.controls ?? {}) };
      if (k === 'normal') delete next[id]; else next[id] = k;
      save.controls = next;
      on.controls?.(); renderControls();
    }));
    // the cat's sparkles (src/game/guide-rule.ts): as the world has them (none stored), always, only when asked
    $('pBody').querySelectorAll<HTMLElement>('[data-hints]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.hints as HintsChoice;
      if (k === 'world') delete save.hints; else save.hints = k;
      on.change(); renderControls();
    }));
    $('pCtlBack').addEventListener('click', renderParents);
  };
  // The worlds (WORLD-31, the customer's «(б)» of 2026-12-11): a view of its own with the three choices of how the worlds
  // are - the free pass between them, the time of day, the season - moved here from the controls' view, which had no
  // room for a third. Each applies as the controls' do: written at once, seen at the next entry of a place.
  const renderWorlds = () => {
    const row = (cls: string, id: string, label: Key, on: boolean, text: Key, hint?: Key) =>
      `<div class="prow ${cls}"${hint ? ` title="${t(hint)}"` : ''}><span>${t(label)}</span><button id="${id}" class="${on ? 'sel' : ''}">${t(text)}</button></div>`;
    $('pBody').innerHTML = `<div class="pctl pworlds">${row('pfree', 'pFree', 'p2_free' as Key, save.freeArches === true, (save.freeArches === true ? 'p2_free_on' : 'p2_free_off') as Key)}
      ${row('pday', 'pDay', 'p_day', save.daytime === 'day', save.daytime === 'day' ? 'day_always' : 'day_clock', 'p_day_hint')}
      ${row('pseason', 'pSeason', 'p_season', save.season === 'summer', save.season === 'summer' ? 'season_summer' : 'season_clock', 'p_season_hint')}
      <div class="pcfoot"><p class="pnote">${t('p_ctl_note')}</p><button id="pWorldsBack">${t('p_code_back')}</button></div></div>`;
    // the free pass between the worlds (the explorer's key, PLAY-36): on - the next arch by the artifact alone
    $('pFree').addEventListener('click', () => { if (save.freeArches === true) delete save.freeArches; else save.freeArches = true; on.change(); renderWorlds(); });
    // the time of day (the customer's «4 - да», 2026-12-08): by the device's clock, or always the day (src/game/daytime.ts)
    $('pDay').addEventListener('click', () => { save.daytime = save.daytime === 'day' ? 'clock' : 'day'; on.change(); renderWorlds(); });
    // the season (src/game/season.ts): by the device's calendar (no field), or always the summer
    $('pSeason').addEventListener('click', () => { if (save.season === 'summer') delete save.season; else save.season = 'summer'; on.change(); renderWorlds(); });
    $('pWorldsBack').addEventListener('click', renderParents);
  };
  const renderCode = () => {
    $('pBody').innerHTML = `<div class="pcode"><p class="pnote">${t('p_code_note')}</p>
      <div class="pcrow"><button id="pCodeCopy">${t('p_code_copy')}</button><textarea id="pCodeOut" readonly rows="2" spellcheck="false"></textarea></div>
      <div class="pcrow"><button id="pCodeLoad">${t('p_code_load')}</button><textarea id="pCodeIn" rows="2" spellcheck="false" placeholder="${t('p_code_paste')}"></textarea></div>
      <div class="pcfoot"><p id="pCodeMsg" class="pnote" role="status"></p>${hasBefore() ? `<button id="pCodeRestore">${t('p_code_restore')}</button>` : ''}<button id="pCodeBack">${t('p_code_back')}</button></div></div>`;
    const out = $<HTMLTextAreaElement>('pCodeOut'), inp = $<HTMLTextAreaElement>('pCodeIn'), load = $('pCodeLoad');
    const say = (text: string, bad = false) => { const m = $('pCodeMsg'); m.textContent = text; m.classList.toggle('bad', bad); };
    const refused = (reason: Refusal) => { disarm(); say(t(`p_code_${reason}` as Key), true); };
    let armed = false;
    const disarm = () => { armed = false; load.textContent = t('p_code_load'); };
    $('pCodeCopy').addEventListener('click', async () => {
      out.value = await toCode(save);
      try { await navigator.clipboard.writeText(out.value); say(t('p_code_copied')); } catch { out.select(); say(t('p_code_select')); }
    });
    inp.addEventListener('input', () => { disarm(); say(''); });
    load.addEventListener('click', async () => {
      if (!armed) {
        const r = await fromCode(inp.value);
        if (!r.ok) return refused(r.reason);
        armed = true; load.textContent = t('p_code_sure'); say('');
        return;
      }
      const r = await loadCode(save, inp.value);
      if (!r.ok) return refused(r.reason);
      location.reload();
    });
    // The way back (decision of the lead, 2026-11-18): while the game a code replaced is kept, it can be given back - with
    // the same second tap; the game given back takes its place there, so the same button undoes it again.
    const restore = document.getElementById('pCodeRestore');
    let back = false;
    restore?.addEventListener('click', () => {
      if (!back) { back = true; disarm(); restore.textContent = t('p_code_restore_sure'); say(''); return; }
      const r = restoreBefore(save);
      if (!r.ok) { back = false; restore.textContent = t('p_code_restore'); return refused(r.reason); }
      location.reload();
    });
    inp.addEventListener('input', () => { if (back && restore) { back = false; restore.textContent = t('p_code_restore'); } });
    $('pCodeBack').addEventListener('click', renderParents);
  };
  // The gate (PLAY-14): every opening asks a new example, never the one asked last time.
  let gate: GateQuestion | null = null;
  $('btnParents').addEventListener('click', () => {
    bookView(false, save); bookCard.classList.add('hidden');
    gate = gateQuestion(gate);
    $('pTitle').textContent = t('p_title'); dropUpdateButton(); dropLowButtons(); $('gateQ').textContent = tf('gate_q', { a: gate.a, b: gate.b }); $('parentsClose').textContent = t('close');
    gateA.value = ''; $('gate').classList.remove('hidden'); $('pBody').classList.add('hidden');
    show(parents, true);
  });
  gateA.addEventListener('input', () => {
    if (!gate || !gateOpens(gate, gateA.value)) return;
    gateA.blur(); $('gate').classList.add('hidden'); $('pBody').classList.remove('hidden'); renderParents();
  });
  $('parentsClose').addEventListener('click', () => show(parents, false));
}
