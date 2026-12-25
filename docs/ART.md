# Art brief

One sentence: **a bluebird Hokkaido powder morning, as a PS4-era sports game would render it.**
Everything below describes real winter light and snow. Judge the game against how a clear powder day looks.

**Style decision (2026-12-25): realism at the level of a good PS3/PS4 game.** Believable materials, physical light, real reflections, camera effects. The forest keeps its layout, species, sizes and speed, but its surfaces have to reach the same realism as everything else. See ADR 8.

## Two pictures to aim for
- **Powder:** a skier hidden in their own plume, sun low and ahead with a starburst, long blue shadows from every trunk, parallel tracks catching side light, frosted birches glowing at the edges.
- **Carve:** crisp corduroy, saturated cyan jacket and orange trousers against white, deep blue sky, tall narrow snow-loaded firs, powder smoke hanging behind the skier.

## Rules
1. **Snow is never grey.** Lit snow is warm white, shadowed snow is clear blue (cobalt to periwinkle). The jump between the two carries the picture.
2. The sky is deep and saturated overhead, pale at the horizon. Not a flat light blue.
3. The sun sits low and in front or front-side, so shadows run towards the camera and spray is backlit.
4. Trees are **tall, narrow and loaded with snow**, dark blue-green only where the snow has fallen off. Birches are thin, white, branching, frosted.
5. Colour accents are few: the skier, lantern amber, village windows. Everything else is white and blue.
6. Depth in three layers: crisp near, blue-hazed middle forest, pale Mount Yōtei (a clean, symmetric Fuji-like cone with ridged gullies and a flat summit).
7. Realistic surfaces with fine detail at every distance. No cartoon outlines, painted cloud shapes, star-shaped sun drawings or visible facets.
8. The horizon line sits in the upper 40% of the frame while skiing. The slope must read as steep.

## Moods
| Location | Light | Palette | Feel |
|---|---|---|---|
| Hirafu | 08:40, morning sun ahead, clear | cobalt sky, warm white, long blue shadows | crisp, open, corduroy |
| Furano | 13:30, bright overcast with sun breaking through | pearl, pale jade, soft blue | hushed, deep, close trees, falling snow |
| Rusutsu | 16:05, golden hour | amber and rose light, violet shadows | fast, dramatic, windblown |
| Midnight | 22:30, moon and lanterns | indigo, moonlit blue snow, amber pools of light | calm, glowing, big soft flakes |

## UI
The world is realistic, the interface is the stylish layer on top: the polished, animated, collectible look of a modern Japanese action RPG menu. Gear costs the yen earned on the hill. The outfit gacha follows ADR 14: no real money, nothing timed, chances always on screen.

1. **Shapes.** Crisp plates with two cut corners, or slanted bars. No rounded cards, no glass blur. Tokens (`--cut`, `--slant`, `--hex`, `--gem`) live in `src/ui/css/base.css`.
2. **Colour.** Deep navy, clean white, ice blue `#8fdcff` and gold `#f5cf73` line work, one hot accent `#e3174c`. Each screen has one hot button. Rarity adds blue (R), violet (SR) and gold with a pale rainbow edge (SSR) to gear and pulls, nowhere else.
3. **Type.** Zen Kaku Gothic New: 900 slanted for names and numbers, 700 and 400 for text. English leads, Japanese sits beside it. 11 px is the smallest size on phones.
4. **Motifs.** Snow crystal, four-point star, halftone dots, diagonal bands. Icons and gear drawings are our own SVGs in `icons.tsx`.
5. **Motion.** Fast out, soft landing, staggered entrances, transform and opacity only. Diagonal bands cover the moment a world is built. The resting style is always the finished state, so `Calm menus` in Settings and the system's reduced motion setting can drop every animation.
6. **HUD.** Readable first: white type on solid navy plates, checked on bright snow and at night. Readouts and call-outs keep to the edges and corners, never over the skier or the line ahead.
7. **Derived, not saved.** Player level, gear stars, difficulty and rank come from existing data (`meta.ts`). The interface keeps only what has been seen and the calm switch, under its own storage key.
8. **Gacha.** Prices, chances, guarantee and refunds are read from `src/config/gacha.ts`, never typed into the screen. A pull is paid and saved before it plays: lights fall into the snow, a beam takes the colour of the best result, then one card at a time. No fake near misses, no flashing, Skip at every step.
9. **Trying on.** Any outfit can be seen on the real skier before it is owned. Only a button that says so equips it.
10. **Yuki.** She stands in the bottom left corner on every screen, on the bottom edge or behind the solid top edge of a panel, never cut off in mid-air. Without room she is a framed portrait. Her words start beside her hair and never reach the skier. Never over a button, a price, a chance or the outfit being tried on. No canvas of hers runs during a ski run or behind another layer. Lines are data in `src/config/yukiLines.ts`, topics are chosen in `yukiTalk.ts`, movement in `yukiMotion.ts`. A new feature players may ask about gets a line and, if needed, a question.
11. **Grid.** One margin (`--pad`, 24 px, 14 px on phones), 8 px inside a group, 24 px or more between groups, coins always at the top right. Home is one column on the right that ends in Start run; the middle belongs to the mountain and the skier. Small things (records, photo, help, settings) have no plate. Shade only behind words, so a morning stays a morning.
12. Text contrast is at least 4.5:1. Every screen works by keyboard, with visible focus, and by touch at 844x390 and 390x844.

**Location card pictures** are the game itself. After a visible change to the world, start the dev server and run `node src/ui/art/capture.mjs <port>`. It rewrites `src/ui/art/*.jpg` with the same framing, about 50 to 90 KB each. Never edit them by hand.

## Skier detail bar
The skier is on screen all game, so they get the most detail. Target: clothes that behave as cloth over a body.

1. **Folds follow the pose.** Creases bunch at the inner elbow, waist, hip and behind the knee as joints bend. The back pulls tight in a tuck.
2. **Wind shows on the clothes.** Hem, sleeves and trousers ripple more with speed and boost. Pom, goggle strap, zip pull and pole straps lag and flutter.
3. **Materials differ.** Glossy puffy nylon, matte woven trousers, ribbed wool, hard plastic boots with buckles, mirrored lens that reflects sky and sun, stitched gloves with separate fingers. Seams, pocket zips, a lift pass. Snow builds up on boots, knees and hem in powder and after a fall.
4. **Skis are real skis.** Readable top-sheet graphic, metal edges, detailed bindings and brakes.
5. **Nothing hollow or bare.** Hair under the beanie, neck inside the collar, an inside to the hat, hem closed around the hips, cuffs over the boots.
6. **Falls end in a plausible sprawl.** Spine and hips have limits, the torso never folds over the legs.

Judge from the chase camera first (directly behind, in a tuck), then at 2 m. Budget: 60k triangles and 1.5 MB for the player, a lighter version for other skiers.

## Moon detail bar
The moon is the hero of Hokkaido Midnight. It has to hold up as a close-up in photo mode.

1. **Recognisable surface.** The real layout of dark maria, bright highlands, and ray craters such as Tycho. Not a plain disc, not random blotches.
2. **It is a sphere.** Slightly gibbous, soft terminator, craters picking up relief near the shadow edge, a hint of earthshine on the dark side.
3. **It lights the air.** Layered halo, faint 22 degree ring when the weather is thin, silver rims on clouds that pass in front of it.
4. **It lights the scene.** Moonlight direction matches the disc. Cool glints on the snow below it, soft rim light on Mount Yōtei and the treetops.
5. Crisp at normal field of view, larger than life as in an anime film but smaller than Yōtei. Bloom never washes out the surface.

## Light and reflection bar
1. **Sun path on snow.** A bright, broken band of glare runs from under the sun towards the camera, strongest on groomed and icy snow, weak in fresh powder. It moves with the camera.
2. **Sparkle.** Thousands of tiny glints inside and around that path that twinkle as the view moves, stable when it does not.
3. **Sheen.** Corduroy ridges and scraped snow catch a soft specular edge. Shadows stay clear blue.
4. **Exposure like a camera.** The sun may burn out, the snow around it glows, everything else keeps detail. Lit snow is white, never yellow or grey, except at golden hour.
5. **Lake Tōya, Rusutsu.** The lake fills the valley below the run with Nakajima island in the middle. It never freezes. Water is dark and calm with a long golden sun path, broken by ripples, and the far shore is hazed.
6. **Moon path, Midnight.** The same effect, cool and dimmer, on the snow under the moon.
7. **Camera.** Motion blur at speed, gentle bloom, very light grain. The skier stays sharp.

## Forest detail bar
1. Same trees in the same places, same LOD scheme and budget. This is a surface and shading upgrade, not a rebuild.
2. Needles read as needles: alpha-tested or fine-cut sprays at the snow edges, not smooth green sheets. Snow on boughs has soft irregular edges, crumbs and thickness, not egg-shaped lumps.
3. Bark has relief and colour variation. Birch bark peels, with dark knots.
4. Sunlight shines through frosted twigs and thin snow. Shaded snow is blue, contact shadow sits under every bough and around every trunk.
5. Rocks are layered basalt with cracks, frost and wind-packed snow.
6. No dot pattern in fades: temporal anti-aliasing smooths the dither.
