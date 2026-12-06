/**
 * «Моя галявина» (WORLD-29) is built in dev while dev stays publishable (the lead, 2026-12-06): until it is published
 * (the claim of publication 2 drops this flag in one line) its wickets are not in the scenes and it is never downloaded -
 * only with `?debug&glade` in the address (the part "glade" of tools/worlds.mjs, the walkthroughs that play it).
 * Set once at the start (src/main.ts), read by the hub and the first world as they are built, and by the download of
 * the next worlds.
 */
let open = false;
/** Is the glade asked for in this address: with debug on and the parameter `glade`. */
export const gladeAsked = (debug: boolean, params: URLSearchParams): boolean => debug && params.has('glade');
export function setGladeOpen(on: boolean): void { open = on; }
/** Is the glade open in this game: its wickets in the scenes, its files downloaded. */
export const gladeOpen = (): boolean => open;
/** The next worlds to download (src/worlds/index.ts nextWorlds) without the glade while it is shut. */
export const withGlade = (next: readonly string[], on = open): string[] => next.filter((id) => on || id !== 'glade');
