#!/usr/bin/env node
// The samples of the sounds of nature for the customer to hear (the lead's plan of 2026-12-08): each place's set
// (src/core/nature-sets.ts) rendered offline in Node through Vite's loader (the same code the game will run in a worker),
// written as 16-bit stereo WAV, then MP3 by ffmpeg when it is there. No browser, no walkthrough.
//   node tools/nature-render.mjs <out dir> [seconds=25] [place[:night],...]
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) { console.error('usage: node tools/nature-render.mjs <out dir> [seconds] [place[:night],...]'); process.exit(2); }
const seconds = Number(process.argv[3] ?? 25);
const which = (process.argv[4] ?? 'fairy,fairy:night,forest,sea,sweet,sky,hub').split(',');
mkdirSync(out, { recursive: true });

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { NATURE, renderMix } = await vite.ssrLoadModule('/src/core/nature-sets.ts');
  const { RATE } = await vite.ssrLoadModule('/src/core/nature-dsp.ts');
  for (const w of which) {
    const [place, when] = w.split(':'), night = when === 'night' ? 1 : 0;
    const set = NATURE[place];
    if (!set) { console.error(`no set of "${place}"`); process.exitCode = 1; continue; }
    const t0 = performance.now(), { l, r } = renderMix(set, night, seconds), ms = performance.now() - t0;
    const n = l.length, buf = Buffer.alloc(44 + n * 4);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
    buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(RATE, 24);
    buf.writeUInt32LE(RATE * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
    for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4); }
    const name = `nature-${place}${night ? '-night' : ''}`, wav = join(out, `${name}.wav`);
    writeFileSync(wav, buf);
    const mp3 = join(out, `${name}.mp3`), ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '128k', mp3]);
    console.log(`${name}: ${seconds} s rendered in ${ms.toFixed(0)} ms${ff.status === 0 ? `, ${mp3}` : `, ${wav} (no mp3: ${String(ff.stderr).trim().slice(0, 80)})`}`);
  }
} finally { await vite.close(); }
