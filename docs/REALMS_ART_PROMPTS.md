# Hidden Realms: art still needed (what the new code is waiting for)

Status on 2026-12-06: the code side of improvements A, D and E is done (3D-rendered figure pictures from three camera heights, carved fields, shadows, the die in the world, new sound, a full-height table screen). I made the figure art myself with a 3D render, so those cost no image credits. What is left needs your ChatGPT pictures. In order of impact:

1. **B1 to B4: the four horizon backdrops** (the biggest visual step: they give the chase view a world to look at instead of an empty dark sky). Start with B1 only, send it to me, then do B2 to B4 attached to B1 for consistency.
2. **C2 then C1: the pop-up landmarks and the clean board** (the great tree, the observatory, the archive towers and the vault gate standing up instead of lying flat). Do C2 first. C1 is the risky one (ChatGPT may move the grid); check it against `_Source_Material/realms/layout_guide.png`.
3. **B5 (optional): table wood.** The table is a plain dark gradient in code for now.
4. **E1 (optional): ornamental plaques and dice tray.** The plaques and the tray are drawn in code now, so only do this if you want them richer.

Save the finished pictures as PNG in `_Source_Material/realms/` with these names and tell me: `bg_wilds.png`, `bg_observatory.png`, `bg_archive.png`, `bg_vaults.png`, `landmarks_sheet.png`, `board_v6_clean.png`, `table_wood.png`, `ui_parts.png`. I cut them out and wire them in.

How to work (saves credits): new chat per asset family, attach the images named in each prompt, one image per message, download as PNG (no screenshots), show me before you spend more.

## The style block (paste at the start of every prompt below)

```
World: THE HIDDEN REALMS, an ancient society of explorers and scholars who discover, document and protect forgotten places, creatures and objects. Its headquarters has a vast candlelit library, a natural-history museum, an observatory, alchemical workshops and deep vaults. Every object looks as if it has a history and a purpose.
Look: cinematic painterly realism, premium fantasy-film production quality, hand-crafted and aged. Not cartoon, not childish, not neon, not over-saturated, not generic mobile-game art, no science-fiction, no modern technology.
Main colours: midnight blue, deep burgundy, aged parchment, weathered stone, aged silver. Accent: antique gold and warm bronze (gold looks like real metal with soft reflections, never flat yellow). Emerald green only as a small accent, never as the main colour.
Materials: hand-carved dark walnut and oak, embossed leather, engraved brass, bronze and silver, hand-blown glass, dark polished stone, weathered parchment, old book bindings, wax seals, fine botanical engravings.
Light: warm candlelight, soft light through tall Gothic windows, controlled shadows, gentle reflections on metal and glass. Mysterious and inviting, never frightening, never too dark: important game elements must stay clearly readable.
Magic: subtle and rare. Nothing glows unless the asset description says so. No floating particles, no magical smoke by default.
Ornament language (reuse everywhere): engraved borders, small crests and wax seals, celestial diagrams, old map details, antique keys, discreet runes, botanical sprigs (oak, laurel, fern).
Architecture: Victorian, Gothic, medieval and classical European: vaulted ceilings, arched doorways, carved panels, brass railings, tall windows.
Never: text or letters in the picture (unless asked), logos, copyrighted characters, props or locations from existing films, books or games.
Consistency rule: every asset must look made by the same studio for the same universe: same colours, materials, light and level of detail.
```

## B1 to B4: horizon backdrops (one request each)
Attach: `_Source_Material/realms/board_v5.webp` (style reference) and, for B2 to B4, the finished B1 as a consistency reference. Pick ONE scene line per request.

```
[PASTE THE STYLE BLOCK (below) HERE]

Create ONE image, 1536 x 1024 pixels, landscape: a wide, calm, atmospheric BACKGROUND view for a fantasy board game. It will be seen far behind a game board, so it must stay quiet, dark and low in contrast. Nothing in it should compete with game pieces.
Camera: eye level, looking straight ahead, horizon at exactly one third of the image height from the bottom. Everything below the horizon is a dark, nearly featureless floor fading into shadow.
LEFT QUARTER and RIGHT QUARTER of the image fade smoothly into near-black (#06090b) so that four of these pictures can stand side by side in a dark room without visible seams.
SCENE: [B1 THE ENCHANTED WILDS: an ancient forest at dusk, giant moss-covered oaks and ferns fading into soft mist, a few faint amber lanterns very far away, muted natural greens and earth tones]
[B2 THE CELESTIAL OBSERVATORY: the inside of a vast dark observatory dome, an open slit to a deep midnight-blue sky with real-looking stars, large antique brass instruments in silhouette, faint silver highlights]
[B3 THE GRAND ARCHIVE: an immense vaulted library hall, tall walnut shelves of old books vanishing upward into darkness, a few warm candle lights on reading desks far away, burgundy and parchment tones]
[B4 THE FORGOTTEN VAULTS: a deep underground hall of weathered stone and dark iron, massive closed vault doors with aged gold details far in the distance, a faint ember-red glow from cracks low in the floor, dramatic shadows]
Light: soft, controlled, mysterious but readable; the brightest point no brighter than mid-grey; no strong spotlight.
Do NOT include: people, creatures, text, letters, a game board, game pieces, dice, frames, borders, logos, a vignette frame, watermark, magenta.

```

## B5: table wood (optional)
Attach `board_v5.webp`.

```
[PASTE THE STYLE BLOCK (below) HERE]

Create ONE image, 1024 x 1024 pixels: a flat, evenly lit, SEAMLESSLY TILEABLE texture of very dark hand-oiled walnut wood with fine straight grain running left to right, subtle wear, no knots, no large features. Viewed straight on, no perspective, no shadow, no vignette, uniform brightness from edge to edge so it can repeat without visible seams. Do NOT include: text, objects, borders, frames, light spots.

```

## C2: landmark cut-out sheet
Attach `board_v5.webp`.

```
[PASTE THE STYLE BLOCK (below) HERE]

Create ONE image, 1536 x 1536 pixels, square, divided into a 2 x 2 arrangement (no lines, just four objects with generous magenta space between them). Flat pure magenta background #FF00FF everywhere, no gradient, no floor, no shadows on the background.
Each object is a free-standing LANDMARK from the attached board, painted as a cut-out for a pop-up diorama, seen from a camera 20 degrees above the ground (low three-quarter view), standing on a small irregular patch of its own ground (about 1/4 of the object's width deep) that ends in a clean edge:
TOP-LEFT: the ancient great oak of the Enchanted Wilds: massive gnarled trunk, spreading roots, a broad canopy of deep green leaves with soft amber light inside it, moss and ivy.
TOP-RIGHT: the Celestial Observatory: a small domed observatory tower of dark stone and brass with warm windows, and beside it a large antique armillary sphere of brass rings on a carved stand.
BOTTOM-LEFT: the gate of the Forgotten Vaults: a heavy arched stone gateway with dark iron doors and aged gold details, ember glow at its threshold, a few red crystals at its foot.
BOTTOM-RIGHT: the Grand Archive: a cluster of three slender gothic library towers of blue-grey stone with warm lit windows, an open ancient book on a lectern in front of them.
Same light for all four: warm key light from the upper left, soft ambient occlusion at the ground. Each object roughly the same height (about 40 % of the image height). Photoreal painterly concept art, adult and elegant.
Do NOT include: text, people, creatures, game pieces, frames, magenta tint on the objects, glow spilling onto the background. Keep the magenta 100 % flat so it can be cut out.

```

## C1: clean board without the landmarks (do after C2)
Attach `_Source_Material/realms/board_v5.webp` (the image to edit) and `_Source_Material/realms/layout_guide.png`.

```
EDIT the first attached image. Keep EVERYTHING exactly as it is (same size, same 15 x 15 grid, the same arms, slabs, seams, round plates, centre compass, frame and colours, pixel-aligned to the second attached layout image), with ONE change only:
In the OUTER corner of each of the four worlds, REMOVE the tall landmark and replace it with the matching flat ground, seen from directly above:
- top-left Enchanted Wilds: remove the great tree; replace with mossy forest floor, roots fading into the moss, ferns lying flat, small stones.
- top-right Celestial Observatory: remove the armillary sphere, the domed building and the large instruments; replace with a dark stone floor inlaid with a fine gold star-chart mosaic and constellation lines.
- bottom-right Grand Archive: remove the towers, the buildings, the open book and the globe; replace with a floor of old blue-grey stone tiles with brass inlay lines and a few scattered parchment pages lying flat.
- bottom-left Forgotten Vaults: remove the gates, stairs and towers; replace with dark charcoal stone floor with fine glowing ember cracks and a few small red crystals lying flat.
Everything must be strictly top-down and flat (no height, no perspective, no tall objects). Do NOT add discs, circles, text or pieces. No magenta.

```
If the grid moved by even a few pixels, tell me. I can realign it or keep the painted landmarks and use the cut-outs only as a chase-view overlay.

## E1: interface parts (optional)
Attach `board_v5.webp`.

```
[PASTE THE STYLE BLOCK (below) HERE]

Create ONE image, 1536 x 1024 pixels, flat pure magenta #FF00FF background, showing these separate game-interface pieces with generous magenta space between them, all straight-on (no perspective), same warm light from the upper left, same materials (dark aged bronze, antique gold hairlines, dark polished stone):
1. FOUR small horizontal PLAYER PLAQUES (each about 420 x 120 px), dark stone with an engraved bronze frame, a round empty bronze ring on the left for a portrait, an empty dark area for a name, and on the right FOUR tiny empty round gem sockets in a row. Each plaque has ONE small inlaid gem at its top centre: emerald, citrine, sapphire, ruby. Otherwise identical.
2. ONE DICE TRAY seen straight from above: a shallow square tray of dark walnut lined with deep burgundy felt, with an engraved brass rim, about 300 x 300 px, empty.
3. ONE thin ornamental DIVIDER LINE in antique gold, about 900 x 40 px, with a tiny star in the centre.
Do NOT include: text, letters, numbers, portraits, dice, game pieces, magenta tint on the objects.

```
