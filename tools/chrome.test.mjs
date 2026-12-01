// tools/chrome.mjs: where Chrome is and how it reaches the video card on each machine, and that no tool names either
// on its own (a path or a flag written into one tool is what kept the walkthrough from starting on a Mac).
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GL_ARGS, awakeCommand, chromePath, glArgs } from './chrome.mjs';

const here = dirname(fileURLToPath(import.meta.url));

describe('tools/chrome.mjs', () => {
  it('starts the Chrome of the platform', () => {
    expect(chromePath({}, 'linux')).toBe('/usr/bin/google-chrome');
    expect(chromePath({}, 'darwin')).toBe('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  });

  it('takes Linux\'s place on a platform it does not know', () => {
    expect(chromePath({}, 'freebsd')).toBe('/usr/bin/google-chrome');
  });

  it('starts the browser CHROME names on any platform', () => {
    expect(chromePath({ CHROME: '/opt/chrome' }, 'linux')).toBe('/opt/chrome');
    expect(chromePath({ CHROME: '/opt/chrome' }, 'darwin')).toBe('/opt/chrome');
  });

  it('keeps the flags of Linux, the CI runner\'s too, as they were', () => {
    expect(glArgs('linux')).toEqual({
      gl: ['--use-angle=gl', '--enable-gpu'],
      swiftshader: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
  });

  it('reaches the video card of a Mac through Metal: with OpenGL a headless Chrome draws there in software', () => {
    expect(glArgs('darwin').gl).toEqual(['--use-angle=metal', '--enable-gpu']);
    expect(glArgs('darwin').swiftshader).toEqual(glArgs('linux').swiftshader);
  });

  it('gives the flags of this machine', () => {
    expect(GL_ARGS).toEqual(glArgs(process.platform));
  });

  it('keeps a Mac awake for the life of the run and asks nothing of another machine', () => {
    expect(awakeCommand(4242, 'darwin')).toEqual(['caffeinate', ['-di', '-w', '4242']]);
    expect(awakeCommand(4242, 'linux')).toBeNull();
  });

  it('is the only tool that names the path of Chrome or a drawing flag', () => {
    const own = /google-chrome|Google Chrome\.app|--use-angle=|--enable-unsafe-swiftshader/;
    const wrong = readdirSync(here)
      .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs') && f !== 'chrome.mjs')
      .filter((f) => own.test(readFileSync(join(here, f), 'utf8')));
    expect(wrong).toEqual([]);
  });

  it('is asked by every tool that starts a browser', () => {
    const wrong = readdirSync(here)
      .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs'))
      .filter((f) => {
        const text = readFileSync(join(here, f), 'utf8');
        return /chromium\.launch\(/.test(text) && !/chromePath\(\)/.test(text);
      });
    expect(wrong).toEqual([]);
  });
});
