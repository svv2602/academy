/**
 * The words of the view "update" of the parents' section (TECH-13, the customer's word of 2026-12-01: a button that
 * updates the version). What is said and what the one button does, by what the updater knows (src/core/update.ts
 * `UpdateInfo`): no page here, so that every state can be read in a test.
 */
import type { UpdateInfo } from '../core/update';
import { t, tf, type Key } from './strings';

export interface UpdateWords {
  /** The line of the state: what the game knows of a new version, and when it last asked. */
  say: string;
  /** What the button does: ask the site, or switch the new version on now. */
  action: 'check' | 'apply';
  /** The button's words. */
  label: string;
  /** False while the site is being asked or a new version downloads: there is nothing to press for. */
  enabled: boolean;
  /** A new version can be switched on: the mark on the button that opens the view. */
  due: boolean;
}

/** HH:MM of the device's clock. */
export const clock = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

const RESULT: Record<NonNullable<UpdateInfo['last']>['result'], Key> = { latest: 'p_upd_latest', found: 'p_upd_found', offline: 'p_upd_offline', failed: 'p_upd_failed' };

export function updateWords(i: UpdateInfo, time: (ms: number) => string = clock): UpdateWords {
  const due = i.state === 'ready' || i.state === 'differs';
  const asked = i.last ? `${tf('p_upd_at', { t: time(i.last.at) })} — ${t(RESULT[i.last.result])}` : t('p_upd_never');
  const say = i.checking ? t('p_upd_checking')
    : i.state === 'ready' ? t('p_upd_ready')
      : i.state === 'differs' ? t('p_upd_differs')
        : i.state === 'downloading' ? t('p_upd_loading')
          : asked;
  return { say, action: due ? 'apply' : 'check', label: t(due ? 'p_upd_now' : 'p_upd_check'), enabled: due || !(i.checking || i.state === 'downloading'), due };
}

/** The part of a main script's name that tells one build from another: "index-B3xK9a_Q.js" is read out as "B3xK9a_Q". */
export const scriptMark = (name: string | null) => name === null ? '—' : /^index-(.+)\.js$/.exec(name)?.[1] ?? name;
/** How long the page was hidden, for a person: minutes, from two hours on - hours. */
const away = (ms: number) => ms < 120 * 60_000 ? tf('p_min', { n: Math.floor(ms / 60_000) }) : tf('p_upd_hours', { n: Math.floor(ms / 3600_000) });

/**
 * The lines of diagnosis for the grown-ups: what to read out when "it did not update" - enough to tell which way it
 * went (docs/15-tech.md, TECH-13). The build of the page, the script it runs and the one its worker serves, whether a
 * worker waits or installs; then the last asking of the site and the last return from the background, each with its
 * time. Nothing of the player is in them: marks of the build, times of the device's clock, words of this list.
 */
export function updateDiag(i: UpdateInfo, commit: string, time: (ms: number) => string = clock): [string, string] {
  const asked = i.last ? `${time(i.last.at)} ${t(`p_upd_d_${i.last.result}`)}` : '—';
  const back = i.back ? `${time(i.back.at)}, ${away(i.back.hiddenMs)}, ${t(`p_upd_b_${i.back.did}`)}` : '—';
  return [
    tf('p_upd_diag', { c: commit, own: scriptMark(i.own), served: scriptMark(i.served), w: i.waiting ? '+' : '−', i: i.installing ? '+' : '−' }),
    tf('p_upd_diag2', { asked, back }),
  ];
}
