// Build-time constants, substituted by `define` in vite.config.ts (TECH-10).
/** The day of the build, YYYY-MM-DD (UTC). */
declare const __BUILD_DATE__: string;
/** `git rev-parse --short HEAD` at build time, or "no-git" when the sources were built without git. */
declare const __BUILD_COMMIT__: string;
/**
 * The revision of Pip's model (public/models/pip/: the first 12 hex of the SHA-256 of its files), or "none" when the
 * build has no such folder. It names the cache his files are kept in (vite.config.ts PIP_DIR, src/game/pip-load.ts).
 */
declare const __PIP_REV__: string;
/**
 * The new heroine's lazy folder (public/models/hero-new/, ?hero=new; tools/vite-worlds.mjs `heroNewFolder`): the revision
 * of its files ("none" without the folder), which names the cache they are kept in, and the files themselves, relative to
 * the page (models/hero-new/…). src/game/hero-new-load.ts brings them.
 */
declare const __HERO_NEW__: { readonly rev: string; readonly files: readonly string[] };
/** Her season wear's lazy folder (public/models/hero-season/; tools/vite-worlds.mjs `heroSeasonFolder`), as __HERO_NEW__. */
declare const __HERO_SEASON__: { readonly rev: string; readonly files: readonly string[] };
/**
 * The revisions of the clips of the lazy banks - { <name>: <first 8 hex of the SHA-256 of its bytes> } of public/en/ and
 * public/bank/ (tools/clip-revisions.mjs). A clip is asked for at <folder>/<name>.mp3?h=<revision>, so a clip recorded
 * anew under its old name is a new address for the service worker's cache (src/core/clip-address.ts).
 */
declare const __EN_REV__: Readonly<Record<string, string>>;
declare const __BANK_REV__: Readonly<Record<string, string>>;
/**
 * The revisions of the pictures of the bank of pictures - { <name>: <first 8 hex of the SHA-256 of its bytes> } of
 * public/art/*.webp (tools/clip-revisions.mjs `artRevisions`): a picture is asked for at art/<name>.webp?h=<revision>
 * (src/core/art.ts). A name not in it has no picture in the build.
 */
declare const __ART_REV__: Readonly<Record<string, string>>;
