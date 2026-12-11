/**
 * The pack of the logic tasks is brought apart from the installation (LEARN-33; the customer's word of 2026-12-01:
 * «ядро — подгружать отдельно»). Its code (code/logic/, the chunk of src/logic/index.ts with its styles and texts) and
 * its voice (voice/logic/) are out of the service worker's list and out of the limits of the first load. The pack is
 * no world: the build lists its files in a list of its own (packs.json) that names a cache of its own, so the list and
 * the cache of the worlds hold the worlds alone. The download is the worlds' code all the same
 * (src/core/worldcache.ts, made for that list): one file at a time, each checked by its fingerprint.
 *
 * `ensure` brings what the cache lacks and then loads the code, which hands itself in (./pack.ts `joinPack`). It is
 * asked for in the background - at "Play", and when the network comes back. The pack is no part of the game she cannot
 * go on without: while it is not here the skills give their usual tasks (./wide.ts), nothing waits and nothing is
 * said. Whatever goes wrong - no network, the data saver, no room in the storage, a site updated under the page - the
 * state stays "absent" with the reason, and the next `ensure` tries again. Nothing here throws or writes to the
 * console; offline nothing is asked for at all (a request that can only fail is an error in the console).
 */
import type { WorldCache, WorldError } from '../core/worldcache';
import { joinPack, type Pack } from './pack';

/** The pack's name in the build: its folders code/logic/ and voice/logic/, its entry in packs.json (tools/world-files.mjs PACKS). */
export const PACK_ID = 'logic';
/** The build's list of the packs (tools/vite-worlds.mjs PACKS_LIST): the cache handed to the loader is made for it. */
export const PACK_LIST = 'packs.json';
/** 'ready' - its kinds can be given; 'loading' - being brought; 'absent' - not here, `why` tells the last reason. */
export type PackState = 'absent' | 'loading' | 'ready';
/** Why the pack is not here: of the download (src/core/worldcache.ts), or 'code' - its code did not load. */
export type PackWhy = WorldError | 'code' | null;
/** What the loader needs of the page; the tests hand in stand-ins. */
export interface PackEnv<P = Pack> {
  /** The cache of the packs: `createWorldCache(env, PACK_LIST)`, never the worlds' own. */
  cache: Pick<WorldCache, 'status' | 'download'>;
  /** The code of the pack: `import()` of src/logic/index.ts. */
  load: () => Promise<P>;
  /**
   * Another pack than the logic tasks' (WORLD-31: the seasons, src/game/season-pack.ts): its id in the build
   * (tools/world-files.mjs PACKS) and how its code hands itself in. Unset: the logic tasks' (`PACK_ID`, `joinPack`).
   */
  id?: string;
  join?: (pack: P) => void;
  online: () => boolean;
  /** The data saver: nothing is downloaded in the background (decision R60, src/core/worldcache.ts `mayDownload`). */
  mayDownload: () => boolean;
}
export interface PackLoader {
  state(): PackState;
  why(): PackWhy;
  /** Brings the pack if it is not here; a call while one runs joins it. Resolves with the state it ended in. */
  ensure(): Promise<PackState>;
}

export function createPackLoader<P = Pack>(env: PackEnv<P>): PackLoader {
  const id = env.id ?? PACK_ID, join = env.join ?? ((p: P) => { joinPack(p as Pack); });
  let state: PackState = 'absent', why: PackWhy = null, running: Promise<PackState> | null = null;
  async function bring(): Promise<PackState> {
    try {
      // 'core': the build lists no files for the pack (the development server) - there is nothing to download
      let status = await env.cache.status(id);
      if (status !== 'ready' && status !== 'core') {
        if (!env.online()) { why = 'network'; return 'absent'; }
        if (!env.mayDownload()) { why = 'saving'; return 'absent'; }
        const d = await env.cache.download(id);
        status = d.status;
        if (status !== 'ready' && status !== 'core') { why = d.error ?? 'network'; return 'absent'; }
      }
      join(await env.load());
      why = null;
      return 'ready';
    } catch {
      why = 'code';
      return 'absent';
    }
  }
  return {
    state: () => state,
    why: () => why,
    ensure() {
      if (state === 'ready') return Promise.resolve(state);
      if (running) return running;
      state = 'loading';
      const mine = running = bring().then((s) => { state = s; running = null; return s; });
      return mine;
    },
  };
}
