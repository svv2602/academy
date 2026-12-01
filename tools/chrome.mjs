// Where Chrome is and how it reaches the video card - one place for every tool that starts a browser (tools/shot.mjs,
// tools/worlds.mjs, the measuring scripts). The answer depends on the machine:
//   Linux (the CI runner too): /usr/bin/google-chrome, the card through ANGLE's OpenGL (--use-angle=gl).
//   macOS: Chrome of /Applications, the card through ANGLE's Metal. With --use-angle=gl a headless Chrome on a Mac
//          silently draws in software (SwiftShader) - measured 2026-12-01, Chrome 158 on Apple silicon.
// CHROME=<path> names another browser on any machine.
// A Mac also has to be kept awake for a long run (awakeCommand): asleep, it draws a frame in two seconds and the waits
// of a scenario run out one after another - seen 2026-12-01 with the lid closed on battery.

const PATHS = {
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  linux: '/usr/bin/google-chrome',
};

/** The browser to start: CHROME of the environment, else the usual place of this platform (Linux's for an unknown one). */
export function chromePath(env = process.env, platform = process.platform) {
  return env.CHROME || PATHS[platform] || PATHS.linux;
}

/** Chrome's drawing flags by the value of E2E_GL: `gl` - the machine's video card, `swiftshader` - software. */
export function glArgs(platform = process.platform) {
  return {
    gl: [platform === 'darwin' ? '--use-angle=metal' : '--use-angle=gl', '--enable-gpu'],
    swiftshader: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  };
}

/** The flags of this machine. */
export const GL_ARGS = glArgs();

/**
 * The command that keeps this machine awake while the process `pid` lives, or null where none is needed. On a Mac it is
 * `caffeinate`: no idle sleep. The display is left to go dark on its own timer, which saves the battery (whether a dark
 * display slows a headless Chrome was not measured). A closed lid on battery puts a Mac to sleep whatever is asked - a
 * run does not survive that.
 */
export function awakeCommand(pid = process.pid, platform = process.platform) {
  return platform === 'darwin' ? ['caffeinate', ['-i', '-w', String(pid)]] : null;
}
