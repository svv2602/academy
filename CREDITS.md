# Credits

3D models: **Quaternius** (https://quaternius.com) — CC0 1.0 packs: Ultimate Nature, Ultimate Animated Animals,
Medieval Village, Platformer Game Kit, Ultimate RPG, plus single models (castle, fantasy house, mushroom)
fetched from https://poly.pizza.

Four of these models ship fewer clips than their kits give (`tools/clips.mjs`; the game never plays the rest, and the
first load has a budget): the horse, the fox and the deer of "Ultimate Animated Animals"
(`models-src/animals_pack/Horse_White.glb`, `Fox.glb`, `Deer.glb`) keep the clips Eating, Gallop, Idle, Idle_2 and
Walk; the mushroom king (`models-src/extra/mushking.glb`) keeps Idle, Jump, Jump_Land, Run, Walk, Wave and Yes. The
other clips (the attacks, the deaths, the hit reactions, the jumps) were removed on 2026-12-02 - each model's
`asset.extras.clips` names them; the full set of clips is in the kit's model on the kit's page.

Textured trees, plants, flowers and rocks: Quaternius "Stylized Nature MegaKit" (CC0 1.0), converted from the
OpenUSD copy at https://github.com/chibifire-stages/quaternius-stage with `tools/usd2glb.py`.

Heroine: Quaternius "Universal Base Characters", "Modular Character Outfits - Fantasy" (free standard versions)
and "Universal Animation Library" — all CC0 1.0; original glTF files taken from the public mirror
https://github.com/kirbycope/godot-3d-player-controller-v2 and packed with `tools/pack_hero.mjs`.
Her poses beyond the first nine clips (the customer's word of 2026-12-08: sitting, and next bending, the beds, carrying,
drinking, a chest, a nod, a lantern) come from the same "Universal Animation Library" (`UAL1.glb`) and its second part
"Universal Animation Library 2" (`UAL2.glb`, the same skeleton) — both CC0 1.0 (their `License.txt`: CC0 1.0 Universal,
models by Quaternius), from the same mirror (`assets/universal_animation_library/` and `.../universal_animation_library_2/`);
`tools/pack_hero.mjs --anims-only` takes only the clips the game names into `models-src/hero/anims.glb`.

The new heroine (behind `?hero=new`, the customer's word of 2026-12-11; `models-src/hero-new/child.glb`, shipped as
`public/models/hero-new/child.glb` with its texture, out of the first load; built with `tools/hero/fit.py` and
`tools/hero/hair_tone.py`): the mesh and its texture were generated with the model Tripo H3.1 through the Magnific
service (image to 3D, from three views) on 2026-12-11 on the paid Plus subscription; under the Magnific AI Products
Terms (§7) the result belongs to the subscriber, so it is dedicated to the public domain under CC0 1.0. The input
picture (her T-pose) was generated with the model Seedream 5.5 through the same service on 2026-12-11 from the look
the customer chose (v3, 2026-12-11). The service keeps the prompts: the customer accepted that on 2026-12-10. Tripo's
skeleton was not used (it has no legs): skeleton and weights our own on the Quaternius "Universal Animation Library"
skeleton (CC0 1.0, above), the fair right side of the hair toned like the dark left side, the mesh decimated.

Her season wear (behind `?hero=new`, the customer's word of 2026-12-11: "да, зима и осень сейчас"; `models-src/hero-season/season.glb`,
shipped as `public/models/hero-season/` with its texture, out of the first load; built with `tools/hero/season.py`): a
scarf, mittens, warm boots, a jacket, a raincoat, rubber boots and an umbrella - seven 3D models generated
with the model Tripo v3.1 through the Magnific service on 2026-12-11 on the customer's paid subscription; under the
Magnific AI Products Terms (§7) the result belongs to the subscriber, so it is dedicated to the public domain under CC0
1.0. Their input pictures were generated with the model Seedream 5.5 through the same service on 2026-12-11. Fitting to
her, weights on her skeleton, the smooth cap of hair under the hat and the atlas are our own; so are the winter helmet
with its pompoms (our own shapes and knit picture, in place of a generated hat the customer turned down on 2026-12-11)
and the medallion of the Wheel of the Year.

Heroine as a child before 2026-12-12 (TECH-14; `models-src/hero/child.glb` until then, built with `tools/hero/`; no
longer in the game since the new heroine replaced her): the mesh and its texture
were generated with the Meshy service (https://www.meshy.ai) on a paid plan on 2026-11-15; under Meshy's terms for
paid plans the model belongs to the customer (not CC0). Skeleton and animations: Quaternius "Universal Animation
Library" — CC0 1.0 (the clips are still the game's, `hero/anims.glb`). The queen keeps the heroine models above. Her four normal maps (the hair, the head, the outfit and the arms:
`T_Hair_2_Normal`, `T_Superhero_Female_Normal`, `T_Ranger_Normal`, `T_Regular_Female_Normal`) were taken out of
`models-src/hero/base.glb` and `ranger.glb` by the customer's decision of 2026-12-02 (`tools/no-normals.mjs`: 1.3 MB of the
first load for one character); the kits' models on their pages have them.

The cat (`models-src/extra/cat.glb`): the mesh, its texture, its skeleton (four legs) and its clips (Meshy's cat
idle, walk, run and "act cute" for its dance) were generated with the Meshy service (https://www.meshy.ai) on a paid
plan on 2026-11-19; under Meshy's terms for paid plans the model belongs to the customer (not CC0), the skeleton and
the clips are Meshy's "Service Assets", licensed for use as part of the model. Joined, simplified and its texture
shrunk in Blender for this game.

The characters of the forest (world 2; `models-src/forest/`, shipped with the world from `worlds-data/forest/`): the
meshes and textures of Borovik and Tropka (the gnomes), Kolyuchka (the hedgehog), Shustrik (the squirrel) and Mudrena
(the owl) were generated with the Meshy service (https://www.meshy.ai) on a paid plan on 2026-11-20 (the squirrel and
the owl) and 2026-11-21 (the gnomes and the hedgehog); under Meshy's terms for paid plans the models belong to the
customer (not CC0). Skeletons and clips: the gnomes' skeleton and clips (idle, "Big Wave Hello" for their talk, walk,
run) are Meshy's "Service Assets", licensed for use as part of the model; the squirrel and the hedgehog have Meshy's
skeleton ("Service Assets") with our own clips made in Blender for this game; the owl has our own skeleton and clips
(Meshy rigs no birds). The owlet is the owl's model made small, its texture paler and its head larger, in Blender.
Joined and their textures shrunk in Blender for this game.

The characters of the sea (world 3; `models-src/sea/`, shipped with the world from `worlds-data/sea/`): the meshes and
textures of Khvylia (the mermaid queen), Bulk (the little sea dragon), Pantsyr (the turtle), Kleshnya (the crab) and
Iskorka (the lantern fish) were generated with the Meshy service (https://www.meshy.ai) on a paid plan on 2026-11-22;
under Meshy's terms for paid plans the models belong to the customer (not CC0). Skeletons and clips: our own, made in
Blender for this game (Meshy rigs only bipeds and quadrupeds). Set right in Blender: a stray growth by the turtle's head
cut away, the crab's hat let down onto his eyes and his eyes made black, the fish's stalk and its light added as our own
shapes. Joined and their textures shrunk in Blender for this game.

The characters of the Sweet Land (world 4; `models-src/sweet/`, shipped with the world from `worlds-data/sweet/`): the
meshes and textures of Pastila (the fairy confectioner), Imbir (the gingerbread man), Tyanuchka (the marmalade strongman)
and Kakao (the old miller) were generated with the Meshy service (https://www.meshy.ai) on a paid plan on 2026-11-24;
under Meshy's terms for paid plans the models belong to the customer (not CC0). Skeletons and clips: our own, made in
Blender for this game. Set right in Blender: Pastila's wings added as our own shapes (Meshy gave her none), the faces
joining Pastila's hands to her skirt, Tyanuchka's fists to his belt and Kakao's right hand to his apron cut, Kakao's
near-black beard made chocolate. Their textures shrunk in Blender for this game. Polosatik (the candy-cane watchman) is
made whole in Blender by code for this game, with no generated part: our own, the customer's.

The characters of the Sky Islands (world 5; `models-src/sky/`, shipped with the world from `worlds-data/sky/`): the
meshes and textures of Lazur (the cloud fairy), Mertsal (the stargazer) and Veterok (the ship's boy) were generated with
the Meshy service (https://www.meshy.ai) on a paid plan on 2026-11-25; under Meshy's terms for paid plans the models
belong to the customer (not CC0). Skeletons and clips: our own, made in Blender for this game; Lazur's grey-blue texture
recoloured in code by the parts of her figure (skin, hair, dress, wings, star). Their textures shrunk for this game.
Gromykhalo, the good dragon, is "Dragon Evolved" by Quaternius (https://poly.pizza/m/LlwD0QNUPj) — "Public Domain (CC0)"
on its page (read 2026-11-25); its clips renamed for the game (Flying_Idle as Idle, Yes as Talk, Fast_Flying as Cheer).

The things of the Sky Islands (world 5, step 6b; `models-src/sky/airship.glb`, `windmill.glb`, `drakey.glb`, shipped
with the world from `worlds-data/sky/`), three models by Quaternius, each "Public Domain (CC0)" on its page (read
2026-11-25): "Sail Ship" (https://poly.pizza/m/cIzO4MBPqI), the airship's hull under our own red balloon; "Tower
Windmill" (https://poly.pizza/m/52yaPyaAAG), the three windmills, its blades their turning sails; "Dragon"
(https://poly.pizza/m/VBvzjFIYws), the little dragons, in its own flying clip. Their materials' colours put into their
vertices in code, in the islands' colours.
Pushok, the Sky Islands' cloud lamb (`models-src/sky/pushok.glb`), is made whole in Blender by code for this game, with
no generated part: our own, the customer's.

Pip, the English-speaking guest of season 2 (`models-src/pip/pip.glb`, shipped as `public/models/pip/pip.glb` with this
record in its `asset.copyright`, tools/assets.mjs `PROVENANCE`): the mesh and its
texture were generated with the Meshy service (https://www.meshy.ai) on a paid plan on 2026-11-26; under Meshy's terms
for paid plans the model belongs to the customer (not CC0). The cap recoloured purple by the parts of the figure, the
beak orange. Skeleton (8 bones) and clips (Idle, Walk, Hop, Flap, Yes, Talk): our own, made in Blender for this game by
the scripts of the proposal `season2-pip-meshy-2026-11-26` (`blender/pip.py`, outside the repository).

Pip's grandpa, the captain (season 2, step 3; `models-src/pip/grandpa.glb`, shipped as `public/models/pip/grandpa.glb`
with this record in its `asset.copyright`, tools/assets.mjs `PROVENANCE`): the mesh and its texture were generated with
the Meshy service (https://www.meshy.ai) on a paid plan on 2026-11-26 (the customer's choice of the two previews, gp-a);
under Meshy's terms for paid plans the model belongs to the customer (not CC0). His belly recoloured in one colour.
Skeleton (8 bones) and clips (Idle, Walk, Talk, Yes, Wave, Salute): our own, made in Blender for this game by the scripts
of the proposal `season2-grandpa-rig-2026-12-02` (`grandpa.py`, outside the repository). The hull of his airship
(`models-src/pip/airship.glb`) is the Sky Islands' "Sail Ship" by Quaternius (above, CC0), its balloon our own shape.

The sunken ship of the sea (world 3, 2026-11-22; `models-src/sea/kenney/ship_wreck.glb`, shipped with the world from
`worlds-data/sea/`): Kenney's "Ship Wreck" (https://poly.pizza/m/4qia78IBmZ, https://kenney.nl) — CC0 1.0 on its page
(read 2026-11-22); its materials' colours put into its vertices in code. The sea's other landmarks — the castle of
shells, the throne, the grotto, the arch of the trench, the great shell, the reef's fans — and the cabin's door are our own
simple shapes built in code (`src/worlds/sea/landmarks.ts`); the chest is the Platformer Game Kit's (above).

The heroine's swimming in the sea (world 3; in the build `models/sea/swim.glb`, from
`worlds-test/probe/models/probe/swim.glb`, `tools/vite-worlds.mjs` WORLD_EXTRA_FILES): the clips `Swim_Fwd_Loop` and `Swim_Idle_Loop`
of Quaternius "Universal Animation Library" (`UAL1.glb`) — CC0 1.0, the source of the heroine's clips (above); cut and
compressed with `tools/pack_world_clips.mjs`, clips only, no mesh (`worlds-test/probe/README.md`).

The forest's things (world 2, 2026-11-21): the bridges, the fence, the woodpiles and the signpost are Kenney's
"Nature Kit" 2.1 (https://kenney.nl/assets/nature-kit) — CC0 1.0 (its License.txt: "Creative Commons Zero, CC0");
`models-src/forest/kenney/`. Its undergrowth — bushes, plants, flowers, mossy stones, the mossy log and the berry bush —
is Quaternius "Ultimate Nature" (CC0 1.0, above), moved from `models-unused/nature_pack/` to `models-src/forest/plants/`.
The mushroom houses, the elder's tower and the lanterns are our own shapes (`src/worlds/forest/village.ts`, `decor.ts`).

Heroine's items (crown, wreath, wizard hat, star earrings, star and crystal wands, butterfly wings, and the free items
of the four looks: tiara, little wizard cap, elf ears, flower, moon and leaf wands; `models-src/items/`): our own simple shapes made in Blender for this game with
`tools/items/items.py` — not taken from any pack or service.

The pets' items (the cat's bow, collar, gold bell and hat; the fawn's bell, ribbon, star crown and wreath;
`models-src/pet_items/`): our own simple shapes made in Blender for this game with `tools/items/pet_items.py` on
2026-11-20 — not taken from any pack or service.

Creatures of the first world (`models-src/creatures/`): Quaternius "Bird" (https://poly.pizza/m/gYYC0gYMnw),
"Clownfish" (https://poly.pizza/m/769fHo3eEB) and "Fish" (https://poly.pizza/m/XWl86YFtpF), single models fetched
from https://poly.pizza (its fish packs, https://quaternius.com/packs/animatedfish.html, are CC0 too) — each CC0 1.0
on its page; made static (no skeleton, no animation; the bird's texture turned into flat colours) in Blender.
The fairies and their little flowers are our own simple shapes built in code (`src/worlds/fairy/creatures.ts`),
not taken from any pack or service.

The hub, the Great Tree (`src/worlds/hub/tree-look.ts`, `src/worlds/hub/arch-look.ts`): the trunk, roots and branches,
the stone arches, their veil (a shader), the vines, the nests, the artifacts of the four next worlds, the flowers,
fireflies, grass, lantern fruits and birds are our own simple shapes built in code, not taken from any pack or
service. Its crown reuses the leaves of Quaternius "Ultimate Nature" CommonTree_1-4, its mushrooms the single
mushroom model and the crystal's nest the Crystal2 of "Ultimate RPG" (all CC0 1.0, credited above) - files the first
world already has, no new files.

Portraits of the looks on the start screen (`public/looks/fairy.webp`, `princess.webp`, `elf.webp`, `witch.webp`, 2026-12-08):
frames of the heroine's own model (above) in each look, taken by the game itself with `tools/look-portraits.mjs` -
renders of our model, not generated pictures.

Pictures of the pieces of the building on «Моя галявина» (`public/build-icons/<kind>.webp`, 55 files, 2026-12-09): frames of
our own shapes (`src/game/build/pieces.ts`) with the game's material and light, taken by `tools/build-icons.mjs` - renders of
our own geometry, not generated pictures.
`public/build-icons/`: `wheelbarrow.webp`, `waterbarrel.webp`, `haystack.webp`, `scarecrow.webp`, `well.webp`, `beehive.webp`,
`coop.webp`, `windmill.webp`, `bridge.webp`, `stumphouse.webp`, `pier.webp`, `eclairbench.webp`, `cloudswing.webp` (2026-12-11) -
frames of the pieces of the yard below, taken the same way: renders of those models.

The pieces of the yard of «Моя галявина» (`models-src/glade/yard-decor.glb`, shipped as `worlds-data/glade/models/glade/
yard-decor.glb` and its atlas `tex/yard.webp`; `src/game/build/yard.ts`): a wheelbarrow, a rain barrel, a haystack, a
scarecrow, a well, a beehive, a hen house, a windmill, a little bridge, a stump house, a pier, an éclair bench and a cloud
swing - thirteen 3D models generated with the model Tripo v3.1 through the Magnific service on 2026-12-11 (paid Plus
subscription), one view each, from pictures generated with the model Seedream 5.5 through the same service the same day;
dedicated to the public domain under CC0 1.0; the pictures and the models viewed and accepted by the lead on the customer's
charge of 2026-12-11 («да, делай задел декора»; 2026-12-10: «принимай решение по моделям самостоятельно - у нас уже
согласован основной стиль»). Joined into one model over one atlas by `tools/yard-atlas.mjs`.

The picture of the reserve's easel (world 6; `worlds-data/reserve/story/reserve/w6_picture.webp`, in a build that has the
world) — generated with the model Seedream 5.5 through the Magnific service on 2026-12-14 (paid Plus subscription) after
frames of our own models of the game, the third of three tries; dedicated to the public domain under CC0 1.0; viewed and
accepted by the customer on 2026-12-14. Scaled to 960×536.
`public/art/book-card-reserve.webp` is a 240×180 crop of it (the house with the residents) for the reserve's tile of the book (2026-12-15), 8 KB.

The frames of the reserve's cut-scenes (world 6, WORLD-13; `worlds-data/reserve/story/reserve/`, in a build that has the
world) `w6_intro_1.webp`, `w6_intro_2.webp`, `w6_intro_3.webp`, `w6_back_1.webp`, `w6_back_2.webp`, `w6_back_3.webp` —
generated with the model Seedream 5.5 through the Magnific service on 2026-12-14 (paid Plus subscription) after a frame of
the Sky Islands' cut-scenes for the style, a shot of the reserve and the picture of its easel as references; prompt storage
accepted by the customer (2026-12-10); no studio or artist was named in any prompt. Retouched locally: a girl and an animal
the model added painted out of `w6_intro_2.webp`; the fennec of `w6_back_2.webp` and `w6_back_3.webp` recoloured pale sandy; `w6_intro_3.webp` and
`w6_back_2.webp` moved up by 8 % (the bottom rows mirrored below), so that a phone held sideways does not cut them.
The five feathers are the player's lights, not in the files. Scaled to 960×536. Viewed and accepted by the customer on
2026-12-14. Dedicated to the public domain under CC0 1.0.
Their depth maps `w6_intro_1_depth.webp`, `w6_intro_2_depth.webp`, `w6_intro_3_depth.webp`, `w6_back_1_depth.webp`,
`w6_back_2_depth.webp`, `w6_back_3_depth.webp` — computed from those frames on 2026-12-14 with Depth Anything V2 Small
(Apache-2.0, the ONNX export of onnx-community) by `tools/depth.py`, locally; the model is not part of the game. CC0 1.0.

The characters of the reserve (world 6, «Заповідник»; sources in `models-src/reserve/`, shipped as
`worlds-data/reserve/models/reserve/` in a build that has the world, loaded by `src/worlds/reserve/residents.ts`): Burmylo the badger (`burmylo.glb`), Shustriachka the ground squirrel (`shustriachka.glb`), Babtsia
Povilna the tortoise (`povilna.glb`), Titka Leleka the stork (`leleka.glb`) and a polar bear cub of the Polar edge
(`vedmezha.glb`), and Kovzanchyk the penguin on skates (`kovzanchyk.glb`) - six 3D models generated with the model Tripo
v3.1 through the Magnific service on 2026-12-11 (paid Plus subscription; runs VXNZZfVMMU, IfnTMTDtvE, aFTeBYufSh,
xSvaQ8wjfW, 4R1sgLc9Aa, 8anfa9DIrU), from pictures generated with the model
Seedream 5.5 through the same service; dedicated to the public domain under CC0 1.0; viewed and accepted by the lead on
the customer's charge of 2026-12-11. Simplified to about 3 000 triangles with meshoptimizer, their own skeletons (the
stork's a bird's), weights and clips (Idle, Talk, Walk, Yes) made in Blender for this game.

Mum and dad of "Моя галявина" (`models-src/glade/mom.glb` and `dad.glb`, shipped in `worlds-data/glade/models/glade/` with
their textures, loaded by `src/worlds/glade/parents.ts`): two 3D models generated with the model Tripo v3.1 through the
Magnific service on 2026-12-11 (paid Plus subscription; runs tCYpoPtmZJ, 1lmQblTr4r; image to 3D from three views), from
T-pose pictures generated with the model Seedream 5.5 through the same service on 2026-12-11 from the looks the customer
chose ("мама 1 без фартуха, папа 2", 2026-12-11); under the Magnific AI Products Terms (§7) the result belongs to the
subscriber, so it is dedicated to the public domain under CC0 1.0; viewed and accepted by the lead on the customer's
charge of 2026-12-11. The service keeps the prompts: the customer accepted that on 2026-12-10. Decimated to 10 000
triangles, the texture to 1024; skeleton and weights our own on the Quaternius "Universal Animation Library" skeleton
(CC0 1.0, above), the joints found from the mesh's shape (`tools/hero/fit_adult.py`); they play the heroine's clips.

Pictures of the funny word problems and the orders of the building (the bank of pictures, `public/art/`, `src/core/art.ts`),
each file:
`pastila_cakes.webp`, `imbir_buttons.webp`, `rusalka_combs.webp`, `lazur_pillows.webp`, `iskorka_caves.webp`,
`dragon_sneeze.webp`, `kakao_sacks.webp`, `bulk_hides.webp`, `owl_stars.webp`, `shustrik_nuts.webp`, `fox_secrets.webp`,
`cat_sleep.webp`, `star_gazer.webp`, `yunga_knots.webp`, `borovik_mushrooms.webp`, `tsvirinka_letters.webp`, `captain_jam.webp`,
`queen_baking.webp`, `tyaguchka_cakes.webp`, `queen_tea.webp`, `turtle_icecream.webp`, `pushok_clouds.webp`, `pip_words.webp`,
`plot-seeds.webp`, `plot-store.webp`, `job-path.webp`, `job-flowers.webp`, `job-boards-left.webp`, `job-wall.webp`,
`job-windows.webp`, `job-fence.webp`, `job-bench.webp`, `plot-treats.webp`, `mudrena_books.webp`, `plot-beds.webp`,
`unicorn_rainbow.webp`, `kleshnya_soup.webp`, `dragon_marshmallow.webp`, `yasen_words.webp` —
generated with the model Magnific One through the Magnific service on 2026-12-10 (paid Plus subscription), dedicated to the public
domain under CC0 1.0; the residents drawn after frames of our own models of the game; accepted by the lead on the customer's charge
of 2026-12-10. Made into webp by `tools/art.mjs`.

Pictures of the book of treasures (the bank of pictures, `public/art/`, shown by `src/ui/book-art.ts`), each file:
`book-card-forest.webp` (the postcard of the Enchanted Forest) — generated with the model Magnific One through the Magnific
service on 2026-12-10 (paid Plus subscription), dedicated to the public domain under CC0 1.0; viewed and accepted by the lead on
the customer's charge of 2026-12-10 20:13 («…делай согласование самостоятельно - ты ведущая»). Made into webp by `tools/art.mjs`.
`book-card-fairy.webp`, `book-card-glade.webp`, `book-card-hub.webp`, `book-card-sea.webp`, `book-chg-burrow_lit.webp`,
`book-chg-butterfly_flown.webp`, `book-chg-caterpillar.webp`, `book-chg-cocoon.webp`, `book-chg-crown_horns.webp`,
`book-chg-crown_stump.webp`, `book-chg-dance.webp`, `book-chg-drawing_found.webp`, `book-chg-drawing_tree.webp`,
`book-chg-fence.webp`, `book-chg-figure_matched.webp`, `book-chg-firefly_all.webp`,
`book-chg-firefly_got.webp`, `book-chg-flight_flown.webp`, `book-chg-flowerbed.webp`, `book-chg-ledge_shown.webp`,
`book-chg-niche_both.webp`, `book-chg-niche_half.webp`, `book-chg-niche_open.webp`, `book-chg-owlet_hide_played.webp`,
`book-chg-saplings.webp`, `book-chg-sign_heart.webp`,
`book-chg-sign_star.webp`, `book-chg-sprout.webp`, `book-chg-sprouts_tour.webp`, `book-chg-stones_sung.webp`,
`book-chg-tree_bloomed.webp`, `book-chg-voyage.webp`, `book-chg-wings_caramel.webp`, `book-chg-wings_cloud.webp`,
`book-chg-wings_fin.webp`, `book-chg-wings_leaf.webp` (the postcards of the worlds and the pictures of the changes, drawn after
frames of our own models of the game) — generated with the model Magnific One through the Magnific service on 2026-12-10 (paid
Plus subscription), dedicated to the public domain under CC0 1.0; viewed and accepted by the lead on the customer's charge of
2026-12-10 20:13 («…делай согласование самостоятельно - ты ведущая»). Made into webp by `tools/art.mjs`.
`book-ach-all_skills.webp`, `book-ach-all_world_stars.webp`, `book-ach-clean_ten.webp`, `book-ach-collector.webp`,
`book-ach-days_3.webp`, `book-ach-days_5.webp`, `book-ach-explorer.webp`, `book-ach-fifty_tasks.webp`,
`book-ach-first_artifact.webp`, `book-ach-first_shard.webp`, `book-ach-first_task.webp`, `book-ach-secret_chest.webp`,
`book-ach-three_secrets.webp`, `book-ach-tree_bloom.webp`, `book-ach-try_again.webp`, `book-card-sky.webp`,
`book-card-sweet.webp`, `book-chg-hide_played.webp`, `book-chg-letter_delivered.webp`, `sky-post-flower.webp`,
`sky-post-heart.webp`, `sky-post-sun.webp` (the postcards of the Sweet Land and the Sky Islands, two more pictures of the
changes, the three pictures of Chirika's letter and the medals of the achievements - the medals cut from their background by the
same service) — generated with the model Magnific One through the Magnific service on 2026-12-10 (paid Plus subscription),
dedicated to the public domain under CC0 1.0; viewed and accepted by the lead on the customer's charge of 2026-12-10 20:13
(«…делай согласование самостоятельно - ты ведущая»). Made into webp by `tools/art.mjs`.

The cards of the sea's nature of the school of the sea (the bank of pictures, `public/art/`, `src/game/school.ts`):
`school-sea-dolphin.webp`, `school-sea-seahorse.webp`, `school-sea-pelican.webp`, `school-sea-cormorant.webp`,
`school-sea-crab.webp`, `school-sea-gull.webp` (a bottlenose dolphin, a long-snouted seahorse, a great white pelican, a great
cormorant, a marbled crab, a yellow-legged gull) — generated with the model Seedream 5.5 through the Magnific service on
2026-12-10 (paid Plus subscription), dedicated to the public domain under CC0 1.0; viewed and accepted by the lead, who chose these
six of the coast for the school on 2026-12-11. Made into webp of 400 x 400 by `tools/art.mjs`.

The cards of nature of «Заповідник» (the world's own files, `worlds-data/reserve/story/reserve/`, downloaded with the world;
`src/game/reserve-cards.ts`; the coast's six are the school's above): `card-bear.webp`, `card-boar.webp`, `card-vulpes.webp`,
`card-hedgehog.webp`, `card-squirrel.webp`, `card-woodpecker.webp` (the forest: a brown bear, a wild boar, a red fox, a hedgehog, a red
squirrel, a great spotted woodpecker), `card-bustard.webp`, `card-hare.webp`, `card-jerboa.webp`, `card-marmot.webp`, `card-skylark.webp`,
`card-souslik.webp` (the steppe: a great bustard, a European hare, a great jerboa, a bobak marmot, a skylark, a speckled ground squirrel),
`card-camel.webp`, `card-fennec.webp`, `card-meerkat.webp`, `card-moloch.webp`, `card-tortoise.webp`, `card-viper.webp` (the desert: a
dromedary, a fennec fox, a meerkat, a thorny devil, a desert tortoise, a horned viper), `card-lagopus.webp`, `card-narwhal.webp`,
`card-polarbear.webp`, `card-caribou.webp`, `card-snowyowl.webp`, `card-walrus.webp` (the polar land: an arctic fox, a narwhal, a polar
bear, a reindeer, a snowy owl, a walrus) — generated with the model Seedream 5.5 through the Magnific service on 2026-12-10 (paid Plus
subscription), with the school's six in one batch, dedicated to the public domain under CC0 1.0; viewed and accepted by the lead on
2026-12-11 (the horned viper and the seahorse redrawn once). Made into webp of 400 x 400 by `tools/art.mjs` (`artWebp`).

The map of the year in the book (the bank of pictures, `public/art/`, `src/ui/book-year.ts`): `year-sticker-snowman.webp` (the
sticker of the fox's snowman) — generated with the model Magnific One through the Magnific service on 2026-12-11 (paid Plus
subscription), its style after a picture of our own (Seedream 5.5); `year-custom-koliadky.webp` and `year-custom-sviatvechir.webp`
(the cards of the customs «Колядки» and «Святвечір»: carollers with a star by a house in the snow, a table of the Holy Supper
under the first star) — generated with the model Seedream 5.5 through the Magnific service on 2026-12-11 (paid Plus
subscription), edited by the same model from our own picture to take the religious details off the background; all three
dedicated to the public domain under CC0 1.0, viewed and accepted by the lead on the customer's charge of 2026-12-11. Made into
webp by `tools/art.mjs` (the sticker 256 x 256, the cards 640 x 640).

`year-custom-oak_spring.webp` (the card «Дуб навесні» of the same map, the Old Oak of the forest in spring leaf and catkins) —
generated with the model Seedream 5.5 through the Magnific service on 2026-12-11 (paid Plus subscription), dedicated to the
public domain under CC0 1.0, made on the customer's charge of 2026-12-11 for the pictures of the seasons and given to the
forest's spring by the lead on 2026-12-12. Made into webp of 640 x 640 by `tools/art.mjs`.

`year-custom-oak_autumn.webp` (the card «Дуб восени» of the same map, the Old Oak of the forest in golden autumn leaf with
acorns) — generated with the model Seedream 5.5 through the Magnific service on 2026-12-11 (paid Plus subscription),
dedicated to the public domain under CC0 1.0, made on the customer's charge of 2026-12-11 for the pictures of the seasons
and given to the forest's autumn by the lead on 2026-12-12. Made into webp of 640 x 640 by `tools/art.mjs`.

`year-sticker-sugar-snowflake.webp` (the sticker of Pastila's sugar snowflake, the winter of the Sweet Land, the same map) —
generated with the model Magnific One through the Magnific service on 2026-12-11 (paid Plus subscription), dedicated to the
public domain under CC0 1.0; accepted by the lead on the customer's charge of 2026-12-12. Made into webp of 256 x 256 by
`tools/art.mjs`.
`year-sticker-lantern-ice.webp` (the sticker of Iskorka's lanterns under the ice, the winter of the sea) — generated with the
model Magnific One through the Magnific service and edited by the model Seedream 5.5 (the knot of its handle made a plain ring)
on 2026-12-11 (paid Plus subscription), dedicated to the public domain under CC0 1.0; viewed and accepted by the lead on the
customer's charge of 2026-12-12. Made into webp of 256 x 256 by `tools/art.mjs`.
`year-sticker-fry-fish.webp` (the sticker of Bulk's fry, the spring of the sea) — generated with the model Magnific One through
the Magnific service on 2026-12-11 (paid Plus subscription), dedicated to the public domain under CC0 1.0; viewed and accepted by
the lead on the customer's charge of 2026-12-11. Made into webp of 256 x 256 by `tools/art.mjs`.
`year-sticker-crab-shell.webp` (the sticker of Kleshnya's things after the storm, the autumn of the sea) — generated with the
model Magnific One through the Magnific service on 2026-12-11 (paid Plus subscription), dedicated to the public domain under
CC0 1.0; accepted by the lead on the customer's charge of 2026-12-11. Made into webp of 256 x 256 by `tools/art.mjs`.
`year-sticker-shells-two.webp` (the sticker of Khvylia's two heaps of shells, the summer of the sea) — generated with the model
Magnific One through the Magnific service on 2026-12-11 (paid Plus subscription), dedicated to the public domain under CC0 1.0;
accepted by the lead on the customer's charge of 2026-12-11. Made into webp of 256 x 256 by `tools/art.mjs`.

`year-sticker-candy-bed.webp` (the sticker of Polosatik's flower bed, the spring of the Sweet Land, the same map) — generated
with the model Magnific One through the Magnific service on 2026-12-11 (paid Plus subscription), dedicated to the public
domain under CC0 1.0; accepted by the lead on the customer's charge of 2026-12-12. Made into webp of 256 x 256 by
`tools/art.mjs`.

`year-sticker-pumpkin-scales.webp` (the sticker of Tyanuchka's fair, the autumn of the Sweet Land, the same map) — generated
with the model Magnific One and edited by the model Seedream 5.5 through the Magnific service on 2026-12-11 (paid Plus
subscription), dedicated to the public domain under CC0 1.0; accepted by the lead on the customer's charge of 2026-12-12.
Made into webp of 256 x 256 by `tools/art.mjs`.

`year-sticker-wheat-sheaf.webp` (the sticker of Kakao's harvest, the summer of the Sweet Land, the same map) — generated
with the model Magnific One through the Magnific service on 2026-12-11 (paid Plus subscription), dedicated to the public
domain under CC0 1.0; accepted by the lead on the customer's charge of 2026-12-12. Made into webp of 256 x 256 by
`tools/art.mjs`.

`src/ui/signs/`: `book.webp`, `close.webp`, `crystal.webp`, `shop-dress.webp`, `star.webp`, `trophy.webp` (the model Magnific
One) and `back.webp`, `check.webp`, `forward.webp`, `heart.webp`, `hint.webp`, `key.webp`, `paw.webp`,
`puzzle.webp`, `scroll.webp`, `shop-crown.webp`, `shop-hair.webp`, `shop-pet.webp`, `shop-shoe.webp`,
`shop-sparkles.webp`, `shop-stall.webp`, `shop-wand.webp`, `shop-wings.webp`, `sound-on.webp`,
`treasure-butterfly.webp`, `treasure-chest.webp`, `treasure-gift.webp`, `treasure-medal.webp`, `treasure-sprout.webp` (the model
Seedream 5.5) — the menus' drawn signs (the pages of a fairy-tale book) — generated with these models through the Magnific
service on 2026-12-10/11 (paid Plus subscription), cut from their background by the same service, dedicated to the public domain
under CC0 1.0; viewed and accepted by the lead on the customer's charge of 2026-12-11 («да, рисуем, страницы сказочной книги»).
`src/ui/signs/shop-season.webp` (2026-12-15) is the picture of the season scarf of the section above (`public/models/hero-season/icons/season-scarf.webp`, Tripo v3.1 through Magnific, CC0) cut to 96x96 as the other signs.
Made into webp of 96 px by trimming, squaring and `sharp` (at most 4 KB each).

(`src/ui/frames/vine.webp`, the vine frame of the shop and the book, was taken out on 2026-12-15 when the windows moved to the parchment frame.)

`src/ui/frames/thin.webp` (the thin frame of the small cards of a choice and a trade: a golden line with sprigs at its corners)
and `src/ui/frames/scroll.webp` (the cat's line: an unrolled scroll) — generated with the model Seedream 5.5 through the
Magnific service on 2026-12-10/11 (paid Plus subscription), dedicated to the public domain under CC0 1.0; viewed and accepted by
the lead on the customer's charge of 2026-12-11 («да, рисуем, страницы сказочной книги»). Made by `sharp`: the frame into a
9-slice of its corners and a run of each edge, its paper made transparent; the scroll into its two rolled ends and a run of its
middle.

Cut-scene frames of the first world (WORLD-13; `public/story/`), each file:
`w1_intro_1.webp`, `w1_intro_2.webp`, `w1_intro_3.webp`, `w1_intro_4.webp`, `w1_intro_5.webp`, `w1_crystal_1.webp`,
`w1_crystal_2.webp`, `w1_crystal_3.webp` — generated with the model `google/gemini-3-pro-image` through the OpenRouter
service on 2026-11-15, dedicated to the public domain under CC0 1.0;
viewed and accepted by the customer on 2026-11-15.
Their depth maps `w1_intro_1_depth.webp`, `w1_intro_2_depth.webp`, `w1_intro_3_depth.webp`, `w1_intro_4_depth.webp`,
`w1_intro_5_depth.webp`, `w1_crystal_1_depth.webp`, `w1_crystal_2_depth.webp`, `w1_crystal_3_depth.webp` — computed
from those frames on 2026-11-15 with Depth Anything V2 Small (Apache-2.0, the ONNX export of onnx-community) by
`tools/depth.py`, locally; the model is not part of the game. Dedicated to the public domain under CC0 1.0.

Cut-scene frames of the second world, the Enchanted Forest (WORLD-13; `worlds-data/forest/story/forest/`, in the build
`story/forest/`), each file: `w2_intro_1.webp`, `w2_intro_2.webp`, `w2_intro_3.webp`, `w2_back_1.webp`, `w2_back_2.webp`,
`w2_back_3.webp` — generated with the model `google/gemini-3-pro-image` through the OpenRouter service on 2026-11-22,
dedicated to the public domain under CC0 1.0; viewed and accepted by
the customer on 2026-11-22.
Their depth maps `w2_intro_1_depth.webp`, `w2_intro_2_depth.webp`, `w2_intro_3_depth.webp`, `w2_back_1_depth.webp`,
`w2_back_2_depth.webp`, `w2_back_3_depth.webp` — computed from those frames on 2026-11-22 with Depth Anything V2 Small
(Apache-2.0, the ONNX export of onnx-community) by `tools/depth.py`, locally; the model is not part of the game.
Dedicated to the public domain under CC0 1.0.

Cut-scene frames of the third world, the Underwater Kingdom (WORLD-13; `worlds-data/sea/story/sea/`, in the build
`story/sea/`), each file: `w3_intro_1.webp`, `w3_intro_2.webp`, `w3_intro_3.webp`, `w3_back_1.webp`, `w3_back_2.webp`,
`w3_back_3.webp` — generated with the model `google/gemini-3-pro-image` through the OpenRouter service on 2026-11-23,
dedicated to the public domain under CC0 1.0; viewed and accepted by the customer on 2026-11-23.
Their depth maps `w3_intro_1_depth.webp`, `w3_intro_2_depth.webp`, `w3_intro_3_depth.webp`, `w3_back_1_depth.webp`,
`w3_back_2_depth.webp`, `w3_back_3_depth.webp` — computed from those frames on 2026-11-23 with Depth Anything V2 Small
(Apache-2.0, the ONNX export of onnx-community) by `tools/depth.py`, locally; the model is not part of the game.
Dedicated to the public domain under CC0 1.0.

Cut-scene frames of the fourth world, the Sweet Land (WORLD-13; `worlds-data/sweet/story/sweet/`, in the build
`story/sweet/`), each file: `w4_intro_1.webp`, `w4_intro_2.webp`, `w4_intro_3.webp`, `w4_back_1.webp`, `w4_back_2.webp`,
`w4_back_3.webp` — generated with the model `google/gemini-3-pro-image` through the OpenRouter service on 2026-11-25
(the second try of `w4_intro_3`, `w4_back_1` and `w4_back_2`), dedicated to the public domain under CC0 1.0; viewed and
accepted by the customer on 2026-11-25. `w4_intro_3` is moved down by 7 % of its height, the sky above drawn on by us. The five lights over `w4_intro_3` and `w4_back_1` are not in the files: the game
draws them (`src/worlds/sweet/story.ts`).
Their depth maps `w4_intro_1_depth.webp`, `w4_intro_2_depth.webp`, `w4_intro_3_depth.webp`, `w4_back_1_depth.webp`,
`w4_back_2_depth.webp`, `w4_back_3_depth.webp` — computed from those frames on 2026-11-25 with Depth Anything V2 Small
(Apache-2.0, the ONNX export of onnx-community) by `tools/depth.py`, locally; the model is not part of the game.
Dedicated to the public domain under CC0 1.0.

Cut-scene frames of the fifth world, the Sky Islands (WORLD-13; `worlds-data/sky/story/sky/`, in the build
`story/sky/`), each file: `w5_intro_1.webp`, `w5_intro_2.webp`, `w5_intro_3.webp`, `w5_back_1.webp`, `w5_back_2.webp`,
`w5_back_3.webp` — generated with the model `google/gemini-3-pro-image` through the OpenRouter service on 2026-11-26
(the first try of each), dedicated to the public domain under CC0 1.0; viewed and accepted by the lead on 2026-11-26 on
the customer's word to generate them. The five golden lights over `w5_intro_3` and `w5_back_1` are not in the files:
the game draws them
(`Shot.glows`, `src/game/story.ts`).
Their depth maps `w5_intro_1_depth.webp`, `w5_intro_2_depth.webp`, `w5_intro_3_depth.webp`, `w5_back_1_depth.webp`,
`w5_back_2_depth.webp`, `w5_back_3_depth.webp` — computed from those frames on 2026-11-26 with Depth Anything V2 Small
(Apache-2.0, the ONNX export of onnx-community) by `tools/depth.py`, locally; the model is not part of the game.
Dedicated to the public domain under CC0 1.0.

Frames of the prologue «Ліра» (the scene before the game, 2026-12-12; `worlds-data/prologue/story/prologue/`, in the
build `story/prologue/`), each file: `prologue_1.webp`, `prologue_2.webp`, `prologue_3.webp`, `prologue_4.webp`, `prologue_5.webp`, `prologue_6.webp`, `prologue_7.webp`, `prologue_8.webp`, `prologue_9.webp`, `prologue_10.webp` — generated with the model Seedream 5.5 through the Magnific service on
2026-12-12 on the customer's paid Plus subscription, from the heroine's and the cat's pictures of the game and one frame of
the same series as references; prompt storage accepted by the customer (2026-12-10). Under the Magnific AI Products Terms
(§7) the result belongs to the subscriber, so it is dedicated to the public domain under CC0 1.0; no studio or artist was
named in any prompt; viewed and accepted by the customer on 2026-12-12 (frames 1-4 «1-ок», the rest «пролог ок»).
Their depth maps `prologue_1_depth.webp`, `prologue_2_depth.webp`, `prologue_3_depth.webp`, `prologue_4_depth.webp`, `prologue_5_depth.webp`, `prologue_6_depth.webp`, `prologue_7_depth.webp`, `prologue_8_depth.webp`, `prologue_9_depth.webp`, `prologue_10_depth.webp` — computed from those frames on 2026-12-12 with Depth Anything V2 Small (Apache-2.0, the ONNX
export of onnx-community) by `tools/depth.py`, locally; the model is not part of the game. Dedicated to the public domain
under CC0 1.0.

Frames of the cut-scenes of the five worlds for the new heroine (?hero=new; the introductions and the returns of the
worlds' stones, drawn again in the prologue's style, 2026-12-12): of the Fairy Kingdom in the pack of the prologue
(`worlds-data/prologue/story/prologue/`, in the build `story/prologue/`) `w1_intro_1.webp`, `w1_intro_2.webp`, `w1_intro_3.webp`, `w1_intro_4.webp`, `w1_intro_5.webp`, `w1_crystal_1.webp`, `w1_crystal_2.webp`, `w1_crystal_3.webp`; of the worlds 2-5
beside their old frames (`worlds-data/<world>/story/<world>/`, in the build `story/<world>/`) `w2_intro_1_new.webp`, `w2_intro_2_new.webp`, `w2_intro_3_new.webp`, `w2_back_1_new.webp`, `w2_back_2_new.webp`, `w2_back_3_new.webp`, `w3_intro_1_new.webp`, `w3_intro_2_new.webp`, `w3_intro_3_new.webp`, `w3_back_1_new.webp`, `w3_back_2_new.webp`, `w3_back_3_new.webp`, `w4_intro_1_new.webp`, `w4_intro_2_new.webp`, `w4_intro_3_new.webp`, `w4_back_1_new.webp`, `w4_back_2_new.webp`, `w4_back_3_new.webp`, `w5_intro_1_new.webp`, `w5_intro_2_new.webp`, `w5_intro_3_new.webp`, `w5_back_1_new.webp`, `w5_back_2_new.webp`, `w5_back_3_new.webp` — generated with the model Seedream 5.5 through the Magnific service on 2026-12-12 on the
customer's paid Plus subscription, from the heroine's and the cat's pictures of the game and one frame of the prologue as
references; prompt storage accepted by the customer (2026-12-10). Under the Magnific AI Products Terms (§7) the result
belongs to the subscriber, so it is dedicated to the public domain under CC0 1.0; no studio or artist was named in any
prompt. Retouched locally (a gem or a star more than the story's count painted out): `w5_back_3_new.webp` one star,
`w4_intro_3_new.webp` one ruby, `w4_back_1_new.webp` three rubies,
`w2_back_3_new.webp` the emerald and the second crystal in the nests (the emerald is in her hand). Moved down in the frame, the top rows mirrored above
them (what is counted stays clear of the cut top of a phone held sideways): `w5_intro_2_new.webp` by 6 %,
`w5_back_1_new.webp` by 3 %, `w2_back_3_new.webp`, `w3_back_3_new.webp`, `w4_back_3_new.webp`, `w5_back_3_new.webp` by 5 %. Viewed and accepted by the customer on 2026-12-12
(«все 11 - ок»: «Вступления всех пяти миров — ок?»), the retouched rubies by the lead the same day.
Their depth maps `w1_intro_1_depth.webp`, `w1_intro_2_depth.webp`, `w1_intro_3_depth.webp`, `w1_intro_4_depth.webp`, `w1_intro_5_depth.webp`, `w1_crystal_1_depth.webp`, `w1_crystal_2_depth.webp`, `w1_crystal_3_depth.webp`, `w2_intro_1_new_depth.webp`, `w2_intro_2_new_depth.webp`, `w2_intro_3_new_depth.webp`, `w2_back_1_new_depth.webp`, `w2_back_2_new_depth.webp`, `w2_back_3_new_depth.webp`, `w3_intro_1_new_depth.webp`, `w3_intro_2_new_depth.webp`, `w3_intro_3_new_depth.webp`, `w3_back_1_new_depth.webp`, `w3_back_2_new_depth.webp`, `w3_back_3_new_depth.webp`, `w4_intro_1_new_depth.webp`, `w4_intro_2_new_depth.webp`, `w4_intro_3_new_depth.webp`, `w4_back_1_new_depth.webp`, `w4_back_2_new_depth.webp`, `w4_back_3_new_depth.webp`, `w5_intro_1_new_depth.webp`, `w5_intro_2_new_depth.webp`, `w5_intro_3_new_depth.webp`, `w5_back_1_new_depth.webp`, `w5_back_2_new_depth.webp`, `w5_back_3_new_depth.webp` — computed from those frames on 2026-12-12 with Depth Anything V2 Small (Apache-2.0,
the ONNX export of onnx-community) by `tools/depth.py`, locally; the model is not part of the game. Dedicated to the
public domain under CC0 1.0.

Voice (`public/voice/`, and of the forest, published 2026-11-24, `worlds-data/forest/voice/` - in the
build `voice/forest/`; every clip has its record in `voice/qa.json`: text, intonation, model, voice):
synthesized speech of the Gemini API (Google), model `gemini-2.5-flash-preview-tts`, its prebuilt voices (the
narrator Puck; each character's voice is set in `src/worlds/<id>/voices.ts`). 249 clips were recorded for this game
with `tools/gen_voice.py` on 2026-11-13 to 2026-11-20 (a paid API key), and the forest's 81 the same way on 2026-11-22
and 2026-11-23; clips of the earlier game, recorded with
the same model and voice, were copied with a script of VOICE-07, without any clip that speaks a name (its bank of
examples, `public/bank/`, was removed on 2026-12-11 together with that script). Each clip was checked by transcribing it back with an OpenAI speech-to-text model; the transcription is not
part of the game. Rights: the Gemini API Additional Terms of Service (https://ai.google.dev/gemini-api/terms, effective
March 23, 2026), "Use of Generated Content": "Google won't claim ownership over that content", and "You're responsible
for your use of generated content, and for the use of that content by anyone you share it with."
The same terms, "Age Requirements", say the Services are not to be used "as part of a website, application, or other
service (collectively, "API Clients") that is directed towards or is likely to be accessed by individuals under the
age of 18". Decision of the customer, 2026-11-20: the game does not call the API, its clips are recorded beforehand;
the service is kept, and the voice goes on being recorded with it.

English voices (`public/en/`, Season 2; 251 clips, the lines of `voice/phrases-en.json`), British English:
- Zephyr - the talking book and Pip, 225 clips: synthesized speech of the Gemini API (Google), model
  `gemini-2.5-flash-preview-tts`, prebuilt voice Zephyr, recorded with `tools/gen_voice.py --en` (a paid API key); each
  clip was checked by transcribing it back and has its record in `voice/qa-en.json`. Rights and the customer's decision
  of 2026-11-20: as in "Voice" above. The 60 lines of Pip were recorded from 2026-11-28 to 2026-12-20. The 165 clips of
  the book (`wb_*`, `ans_*`) were recorded again on 2026-12-21 and 2026-12-22 in place of the earlier Kokoro clips of
  voice `bf_isabella`, which are no longer in the game.
- George - Pip's grandpa, the captain, 26 clips (2026-12-02): synthesized locally, free, with Kokoro-82M (weights
  `kokoro-v1.0.onnx` and `voices-v1.0.bin`, hexgrad/Kokoro-82M, Apache-2.0) through the `kokoro-onnx` package, voice
  `bm_george`, British English. No service is called, and the game does not run the model.

Font of the game (customer's choice 2026-12-02; `public/fonts/`, made by `tools/font.py` with fonttools; licences next
to the files, `public/fonts/OFL-*.txt`). All three are SIL Open Font License 1.1 (not CC0); none names a Reserved Font
Name. Each file is a subset of its font - only the signs the game needs, nothing else changed:
- `nunito.woff2` - Nunito (Copyright 2014 The Nunito Project Authors, https://github.com/googlefonts/nunito), the
  variable `ofl/nunito/Nunito[wght].ttf` of https://github.com/google/fonts, SHA-256
  bb55a5ca5c2042335b3991af27c4d0705d0ef41cac6164ac737fd8f2a1e85207: Latin, the Cyrillic of Ukrainian and Russian, signs;
- `symbols-math.woff2` - Noto Sans Math (Copyright 2022 The Noto Project Authors, https://github.com/notofonts/math),
  `ofl/notosansmath/NotoSansMath-Regular.ttf`, SHA-256 3f495fe933c06786e4d5f6d86b8ee70b6753a68ee3b9d87528726de0f6e2c47d:
  ○ → ⇄ ▲ ● ▼ ↻, which Nunito lacks;
- `symbols-2.woff2` - Noto Sans Symbols 2 (Copyright 2022 The Noto Project Authors, https://github.com/notofonts/symbols),
  `ofl/notosanssymbols2/NotoSansSymbols2-Regular.ttf`, SHA-256
  7d5fb73b7ca67a6798101741f5d280a3d016a56a197afcd4199dbb57b4b82a21: ✕ (customer 2026-12-02: the eight signs from Noto), ⌫ and ✓
  of the panel of digits (customer 2026-12-06, the plan of Season 3: «2 - ок»).
The colour emoji and the digits drawn on the textures of the world (canvas) stay the device's.

Code: Three.js (MIT).
The ways of synthesizing the sounds of nature (`src/core/nature-dsp.ts`: a seeded noise, a smooth random curve, one-pole
filters, the RBJ band-pass, a two-pole resonator, the Chamberlin state-variable filter, a train of decaying sparks, the
fold of a loop's tail over its head) follow the sound bank of "Sunward Roads"
(https://github.com/Cryptopiy/Claude-Opus-5.5-Effort-Test-Racing-Games, `games/6-ultracode-sunward-roads/scripts/audio/
sfx_bank.gd`, MIT, read 2026-12-08), rewritten in TypeScript. Its sounds, models and textures (CC BY 4.0) are not taken:
every bed and call of our nature is our own, made by code (the customer's word of 2026-12-08: «звуки природы из кода»).
The pattern of the sea of clouds under the Sky Islands (`src/worlds/sky/cloud-sea.ts`: stepped crests of three slow
waves, drifting bands of shade, glints on the way to the sun) follows `cloudSeaMat` of "Star Cat Skatepark"
(https://github.com/fanhhh1103/star-cat-skatepark, `src/world/skyOcean.js`, MIT, Copyright (c) 2026 Evan, read 2026-12-13),
written anew over our floor's own material. Its models, posters and other code are not taken.
The cloth of the flag on the ledge by the pier (`src/worlds/sky/cloth.ts`: a grid of points held by stiff links, XPBD,
a fixed step of 1/60 s, the edge on the pole pinned, a gusting wind) follows `XPBDCloth` of "Neon Frontier Bench 2026"
(https://github.com/hobby-programmer-5000/neon-frontier-bench-2026, `works/track-5-kinetic-cloth/xpbd-cloth.js`, MIT,
read 2026-12-13), written anew and smaller. Nothing else of it is taken.
The waterfall (`src/game/waterfall.ts`: one path from the lip down that bends the sheet and carries the spray, the
streams, lace and rim foam of the sheet from layers of noise) follows `cascade()` and the sheet's shader of "4elements"
(https://github.com/TheOrcDev/4elements, `apps/gpt-6.3-astra/src/water.js`, MIT, Copyright (c) 2026 ElementBench
contributors, read 2026-12-13), rewritten for this game; the license's text is in the file.
The bells and the harp of the effects (`src/core/bells.ts`: struck metal as a table of partials with a slow beat - the
tables of a celesta and a chime - and a plucked string by Karplus-Strong with a fractional-delay all-pass and a loop
filter stretching the decay) follow «Dawn» (https://github.com/pwyhack/dawn, `scenes/solstice/audio.mjs`, MIT, Copyright
(c) 2026 Patrick Young, read 2026-12-13), rewritten in TypeScript; its music is not taken (the customer's word of
2026-12-13: «ок, отдай, также добавь сейчас в проект то, что можнт быть полезным»).

The integer hash of the shaders (`src/core/shader-hash.ts`: `pcgHash`, `pcg3d`) is from gokayfem/shader-skills
(https://github.com/gokayfem/shader-skills, `skills/shader-art-coding/glsl/hash.glsl`, MIT, Copyright (c) 2026 gokayfem,
read 2026-12-13), after Jarzynski and Olano, "Hash Functions for GPU Rendering" (JCGT 2020).

The light through the sea's laminaria and their floats as beads (`litThrough`, `src/worlds/sea/sea-look.ts`) follows
day 17 of spite/codevember-2026 (https://github.com/spite/codevember-2026, `17/shaders.js`, MIT, Copyright (c) 2026
Jaume Sanchez, read 2026-12-13): the leaf's transmitted light and the lit-through shell, rewritten for three.js. The
assets of its days are not taken.

The light through the first world's leaves, flowers and lily pads (`src/game/thin-light.ts`) follows the same source
(day 17, MIT, Copyright (c) 2026 Jaume Sanchez): the leaf's transmitted light, rewritten and simpler.

The round door of the castle (`src/worlds/fairy/castle-door.ts`) opens as an iris diaphragm, after
`src/lib/diaphragm.js` of "GlassWorks Cameras" (https://github.com/TrondW/glassworks-cameras, MIT, Copyright (c) 2026
Trond Wuellner and GlassWorks contributors, read 2026-12-13); the leaves here are drawn anew, its code is not taken.

The wind that carries the lanterns of the feast and rocks the lights on the pond (`src/game/lanterns.ts`, `airFlow`: the
curl of a vector potential made of drifting plane waves) follows `airFlow` of «codevember-2026»
(https://github.com/spite/codevember-2026, `23/embers.js`, MIT, Copyright (c) 2026 Jaume Sanchez, read 2026-12-13),
rewritten with the same table of waves; the license's text is in the file. The same wind carries the first world's
fireflies, fluff, petals, leaves and snow (`src/game/meadow/meadow.ts`). Nothing else of it is taken.

`public/art/face-<id>.webp` (the faces of the residents in the task window, 96×96 px, 2026-12-15) — frames of our own models of
the residents, taken by the game itself with `tools/face-portraits.mjs` (their own model and light, on a plain cream backdrop);
not generated pictures.
