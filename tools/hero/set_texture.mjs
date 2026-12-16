// Heroine: puts a texture file (a lossless PNG) in place of the one image of a .glb and names it; nothing else changes.
// Blender's glTF exporter can only write JPEG/WebP, which would touch every pixel of the atlas; hair_even.py writes the
// atlas itself and this puts it in.
//   node tools/hero/set_texture.mjs <in.glb> <atlas.png> <out.glb> [name=T_HeroNew_BaseColor]
import { readFileSync } from 'node:fs';
import { createIO } from '../assets.mjs';

const [src, png, dest, name = 'T_HeroNew_BaseColor'] = process.argv.slice(2);
if (!src || !png || !dest) {
  console.error('usage: node tools/hero/set_texture.mjs <in.glb> <atlas.png> <out.glb> [name]');
  process.exit(2);
}
const io = await createIO();
const doc = await io.read(src);
const textures = doc.getRoot().listTextures();
if (textures.length !== 1) throw new Error(`${src}: expected one texture, found ${textures.length}`);
textures[0].setImage(new Uint8Array(readFileSync(png))).setMimeType('image/png').setName(name);
await io.write(dest, doc);
console.log(`${dest}: texture "${name}" from ${png}`);
