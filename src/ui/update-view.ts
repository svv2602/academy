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

/** The line of diagnosis for the grown-ups: what to read out when "it did not update". */
export const updateDiag = (i: UpdateInfo) => tf('p_upd_diag', { own: i.own ?? '—', served: i.served ?? '—', w: i.waiting ? '+' : '−', i: i.installing ? '+' : '−' });
