# Hidden Realms: design review and proposal for major improvements

Review date: 2026-12-06. Build reviewed: 498 (commit c3183e4). No code was changed for this review.
I ran the app at 127.0.0.1:8809, started a local three-player game (Phil, Anna, Ben = green, yellow, blue), moved figures through `RLS.sync` / `RLS.move` / `RLS.roll`, and took screenshots at desktop (1366x900 and 800x700), iPad landscape (1024x768) and phone portrait (375x812). I also looked at the setup screen, the how-to overlay, the intro cover, the win moment and the match-end screen. I could not open the online lobby without a room, so the colour picker is judged from the code (`rlColoursHTML`).

Screenshots are in `docs/realms-review/`:

| File | What it shows |
|---|---|
| 01_desktop_overview_start.jpg | Overview at 1366x900, figures on the plates |
| 02_desktop_overview_figures.jpg | Overview with figures on the track |
| 03_desktop_chase_mid_move.jpg | Chase view during a move (desktop) |
| 04_desktop_chase_turning_art_upside_down.jpg | Chase camera turning; the painted landmarks lie flat and turn upside down |
| 05_chase_800px_void_above_board.jpg | Chase view: the top 40 % of the stage is empty black |
| 06_closeup_overview_billboard_on_flat_disc.jpg | Close-up (stage scaled 3.2x for inspection): side-view pawns on top-down discs, the yellow glow |
| 07_closeup_chase_glow_and_pawns.jpg | Close-up in the chase view |
| 08_chase_reverse_heading_floating_sheet.jpg | Chase view from the other side: the board is a thin sheet floating in the dark |
| 09_die_in_screen_space.jpg | The die: a white cube hovering over the board, bigger than a figure |
| 10_knockoff_moment.jpg | Knock-off moment (flash and burst) |
| 11_ipad_landscape_overview.jpg | iPad landscape: the board fills about a third of the screen |
| 12_ipad_landscape_chase.jpg | iPad landscape chase view |
| 13_phone_portrait_overview.jpg | Phone portrait overview |
| 14_phone_closeup_pawns.png | Phone, native-resolution crop of the figures |
| 15_phone_portrait_chase.jpg | Phone chase view: half the stage is empty, dust specks float in the dark |
| 16_howto_overlay.jpg | How-to overlay (generic panel, emoji dagger) |
| 17_setup_screen_generic_hero.jpg | Setup screen: the generic green card-room picture |
| 18_win_confetti.jpg | Win moment: multicoloured party confetti outside the board |
| 19_match_end_generic.jpg | Match end: curtains and crown, "Cards played 0", "Rounds won 0" |
| 20_intro_cover.jpg | Intro cover card (good), with a hard-edged rectangle of light to its right |

---

## 1. Verdict in one paragraph

The board picture is good: rich, balanced, adult. Almost everything placed on top of it or around it undercuts it. The figures are front-view photos stood up on a top-down painting, so they read as cardboard cut-outs. The fields are flat gold-rimmed coins printed on slabs that already have their own seams. The glow is a screen-blended CSS bloom about three fields wide. The die is a white casino cube floating in screen space. The board is a paper-thin sheet hanging in a black void, and in the chase view that void fills half the screen. The sound is oscillator beeps. The owner said the game is "not really great except the board design which is a picture". That is accurate, and the reasons can be measured.

---

## 2. Diagnosis

### 2.1 Why the figure looks wrong (the main complaint)

1. **The camera angles disagree.** `hr_pawn_*.webp` is rendered at eye level: the bottom of the base is a straight horizontal line and no top surface of the base is visible (see `_Source_Material/realms/pawn_v2.webp`). The board is painted straight from above. In the overview (`rotateX(14deg)`) the camera looks down at about 76 degrees, so the figure is drawn about 76 degrees off the angle of the ground it stands on. In the chase view (58 degrees of tilt, so the camera is about 32 degrees above the board) the gap is still about 32 degrees. The eye notices this at once: the disc under the figure is a full circle, but the figure's foot is a flat line (screenshots 06 and 14).
2. **The billboard always faces the camera, so its painted lighting turns with the camera.** `.bb` cancels the camera's rotation (`rotateZ(-r) rotateX(-t)`). The highlight painted on the gem therefore always sits at the upper left of the screen. When the chase camera turns 180 degrees, the board's light comes from the other side but the figure's highlight does not move. The figure has its own light and does not share the board's.
3. **Nothing anchors the figure to the ground.** The shadow is an 84x34 radial ellipse at 0.55 alpha. It sits under a field glow that is added with `mix-blend-mode:screen` and `box-shadow:0 0 90px 34px`, so the glow brightens it away to nothing. There is no contact shadow (the dark ring where base meets stone), no cast shadow in a direction, and no reflection on the polished slab. The figure floats.
4. **The figure is too thin, and too much of it is gold.** At iPad-landscape overview a figure is 14x27 CSS px. The coloured gem head is about a third of that, and the brass base and collar are the same value and hue as the gold disc rims, so the base merges into the rim. The blue gem reads as navy-black on dark slabs and the yellow gem disappears on a yellow-lit field (06, 14). Players have to find their pieces by the glow, not by the figure.
5. **Tall pieces stand on flat fields.** The fields are drawn into the floor canvas as flat discs with a fake offset shadow. The figure is the only thing on the board with height, so it looks pasted in, not placed.
6. **Scale.** The die is about 165 board-px wide while a figure is 145 tall and about 45 wide at the base, so the die is visibly bigger than the pieces (09). The owner has already said the die and the pawn must look proportionate.

### 2.2 What else drags the design down

- **No sense of place.** The stage background is a flat radial gradient (`#0e1c18` to `#050a0c`). The board has no thickness, no table, no room and no horizon. In the chase view the upper 40 to 50 % of the stage is empty black, with dust specks floating in it (05, 12, 15). The old 3D version had a sky and a world, and the owner loved that. This gap is the main reason the current version does not feel like being inside the game.
- **The painted landmarks break in the chase view.** The tree, observatory dome, archive towers and vault gates are painted in a three-quarter view but lie flat on the floor plane. When the camera tilts to 58 degrees and turns, they are seen squashed, sideways or upside down (04, 08). A top-down painting only reads correctly from one side.
- **Field design.** The board prompt asked for empty slabs, and the code then draws 72 gold-rimmed discs onto them. That gives two competing grids, slab seams and coin rims. The coloured start, lane and star discs are filled with the player colour at 30 to 62 % brightness, so they look muddy (dull green, brown-red, grey-blue), not like gemstone inlays.
- **The glow is a CSS bloom, not light.** `.fld` is a 96 px disc with a 90 px spread shadow in `screen` blend. The halo covers about three fields and washes out the stone, the pawn and the shadow. Because it is screen-blended white plus colour, the yellow glow turns into a cream fog.
- **The die is a casino object.** It is an ivory CSS cube with black pips and a red 1, shown flat in screen space above the board, not in perspective, with no contact with the board. Its sound is four square-wave beeps.
- **The UI chrome is the app's generic table frame.** The page reserves `calc(100dvh - 330px)` for chrome. On an iPad in landscape the stage is 884x438 and the board fills about a third of the screen. The 40 to 80 px dead band under the stage, the hint line, the full-width gold "Roll the die" bar and a row of 14 emoji reactions all compete with the board. Icons are emoji (🗡️ 🎥 🎲 📜 💰). The chase-view toggle uses `system-ui`. On the phone the turn pill shrinks to "🐼…" (13). The local game screen once showed two hint lines that contradicted each other (18).
- **Typography.** `.rls-shout` asks for the font `Cormorant`, but the app never declares it. `assets/realms/CormorantGaramond.woff2` is only loaded by the prototypes, so "Sent home!", "Starlight!" and "Revenge!" fall back to Georgia with a hard 4 px brown drop shadow. That looks like a children's title card, not engraved fantasy.
- **Effects follow a party grammar.** The win uses confetti in `#ff5ac8` pink and `#5fe0ff` cyan, which the master style rules out ("not neon", "magic is discovered, not advertised"), and it flies outside the board into the empty margins (18). The hop dust and bursts are flat 2D dots in screen space, not light in the world.
- **The screens around the game are generic.** The setup hero is the green casino card room (17). The how-to panel is the app's standard green panel with an emoji dagger (16). The match end is red theatre curtains and a crown with irrelevant stats: "Cards played 0", "Rounds won 0", "A great night at the table." (19). Nothing says Hidden Realms after the intro cover.
- **Sound.** Every sound is a WebAudio oscillator (`tone()`): triangle blips per hop, square waves for the die, a sawtooth for a knock-off. It sounds like an 8-bit arcade game, which works against the premium look more than any single visual fault. There are no world ambiences.
- **Resolution.** The 1125 px board is drawn into an 1800 px canvas. In the chase view on a Retina iPad the board covers roughly 1500+ device pixels, so the painting is visibly upscaled and soft.

### 2.3 The good news (useful for the plan)

- `realms-stage.js` already has a clean boundary: the app only calls `mount, sync, roll, move, choose, clearChoices, setFollow, shields, shout`, and the rules are pure functions. The whole renderer can be replaced behind that API without touching the app, online replay or tests (beyond the stage). That makes the bold option far less risky than it usually is.
- The old 3D prototypes (`prototypes/realms-ludo.html` and others) ran three.js r128 with shadows on the family iPad. They were removed because three.js came from a CDN (`cdnjs`), which the CSP does not allow, not because of performance. A copy kept in the project (for example `assets/vendor/three.module.min.js`) is allowed by `script-src 'self'`.
- The Ludo figure is a lathe shape: it looks the same from every direction around its axis. As a sprite it needs no turntable, only a few camera heights. As a mesh it is about 20 lines of code (`LatheGeometry`).

---

## 3. Proposed improvements

Effort scale: S = one or two sessions, M = three to five sessions, L = more than a week of sessions. Impact is judged against the owner's complaint.

### Improvement A: "One ground, one light". Ground the figures in the current CSS stack
*The option that makes figure and board feel like one world without rebuilding anything.*

**What changes visually**
- Figures are pre-rendered from the camera's real height, so you see the top of the brass base as an ellipse that matches the disc under it. There are three heights (looking down at 70, 50 and 30 degrees) and the code crossfades between them as `cur.tilt` changes (14 degrees → 70-degree sprite, 58 degrees → 30-degree sprite). Because the figure is symmetric around its axis, heading needs no extra frames.
- The figure body is gem-forward: a taller faceted crystal body with a large crown gem, and a slim, dark, aged-bronze base (not bright gold), so the colour fills at least 60 % of the silhouette and the base no longer merges with gold rims.
- Two shadows. (1) A contact shadow: a small dark ellipse squashed by `cos(tilt)`, at 0.8 alpha, drawn *above* the glow layer. (2) A cast shadow: a blurred, stretched copy of the figure's silhouette (the same sprite, `filter:brightness(0) blur(6px)`, `opacity:.45`) lying flat on the board in a fixed world direction, the board's key light from the north-west. It is a child of `.rls-board` without the billboard counter-rotation, so it turns correctly with the board.
- A reflection: a vertically flipped copy of the sprite at 12 % opacity under the base, fading out with `mask-image: linear-gradient`. Only the stone sockets reflect, so it reads as polished stone.
- The fields become recessed sockets, not printed coins. The floor canvas draws each field as a shallow carved well: an inner shadow on the north-west lip and a highlight on the south-east lip. Because the light is fixed in the world, this baked shading is correct from every camera heading, which raised rims in 2D could never be. Rims become thin, dark aged bronze. The start, lane and star sockets get a gemstone inlay (a saturated radial gradient with a specular dot), not a muddy fill.
- The glow becomes light inside the socket: a radial gradient clipped to the socket radius (no 90 px box-shadow, no `screen` blend; use `plus-lighter` or normal blending at 0.6), plus a thin bright arc on the rim and a soft 1.2x-field halo. The figure stays readable on its own field.

**Technical approach (current stack)**
- In `build()`: each pawn gets three `<img>` (`hr_pawn_<c>_e70/_e50/_e30.webp`). In `loop()`, blend opacities from `st.cur.tilt` (piecewise linear). The cast shadow and reflection are extra elements made with `mk()` and placed in `place(h)`. The cast shadow gets `transform: translate(x,y) rotate(135deg) scaleY(.35)` and no counter-rotation. Its length grows with `h.lift` while the figure hops.
- `drawBoard()`: replace `disc()` with `socket()`. It draws two arcs with `createRadialGradient` offset towards the light, a 3 px dark bronze ring, and for coloured sockets an inlay gradient (`rgb(col,1,1.25)` centre to `rgb(col,1,.45)` edge) plus a specular ellipse. All of this is drawn once, so it costs nothing per frame.
- `.fld`: `width/height:88px; border-radius:50%; background:radial-gradient(circle, var(--c2) 0, var(--c) 45%, transparent 72%); mix-blend-mode:plus-lighter; box-shadow:0 0 18px 4px var(--c)`, plus `::after` for a rim arc (`conic-gradient` masked to a ring).
- Raise the shadow's `z-index` above `.fld`. Today the zIndex is `Math.round(h.y)` for pawns only, so give shadows `h.y - 0.5`.

**ChatGPT prompts**

*Prompt A1: figure sheet, one colour per request, four requests in all (green first as the pilot).* Attach: `_Source_Material/realms/pawn_v2.webp` (shape and material reference) and `_Source_Material/realms/board_v5.webp` (style and light reference).
```
[Paste the STYLE BLOCK from docs/hidden-realms/HIDDEN_REALMS_MASTER_STYLE.txt here]

Create ONE image, 1536 x 1024 pixels, landscape. Flat pure magenta background #FF00FF everywhere, no gradient, no floor, no shadow on the background, no reflection on the background.

Show THREE renders of the SAME game figure side by side, evenly spaced, same size, same lighting, each standing upright and centred in its third of the image, each filling about 80 % of the image height:
LEFT: seen from a camera 30 degrees above the ground (low three-quarter view).
MIDDLE: seen from a camera 50 degrees above the ground.
RIGHT: seen from a camera 70 degrees above the ground (looking steeply down, the round top of the base clearly visible as a flat ellipse).

THE FIGURE: an elegant board-game piece for an adult fantasy Ludo, height about twice its base width. A tall faceted EMERALD body (deep green, translucent, cut like a fine gemstone with crisp facets, a soft inner glow at its heart) tapering upward to a large round faceted emerald crown gem. A slim, low base of DARK AGED BRONZE with fine engraved borders and a thin antique-gold edge. The coloured gem is at least two thirds of the visible figure; the metal is a quiet frame, not the main part. Rotationally symmetric (identical from every side).
LIGHT: one warm key light from the upper left and behind the camera, a cool faint rim light from the right, soft ambient occlusion where the gem meets the base. The bottom of the base is a perfect circle seen in perspective, with a thin dark contact line at its foot. No cast shadow on the background.
Photoreal premium craftsmanship, like a museum piece from a luxury board game. Not cartoon, not toy-like, not plastic, not neon.
Do NOT include: text, numbers, labels, a table, a floor, a shadow on the background, other objects, magenta tint on the figure. Keep the magenta 100 % flat so it can be cut out.
```
For yellow, blue and red, repeat the same prompt with these substitutions, attaching the **finished green sheet** as a third image and adding "Match the attached green figure EXACTLY in shape, proportions, base, lighting and camera angles; only the gem colour changes":
- yellow: "a tall faceted CITRINE / golden TOPAZ body (warm honey-gold, clearly yellow-orange, NOT the colour of the bronze base)"
- blue: "a tall faceted SAPPHIRE body (bright royal blue with lighter cornflower highlights, never navy-black)"
- red: "a tall faceted RUBY body (deep crimson with bright pink-red highlights)"

Honest risk: ChatGPT does not keep an object perfectly identical across three angles. Expect one or two retries per colour, and expect small differences in shape between colours. This is the main reason Improvement F (procedural 3D figures) is more reliable.

**iPad performance and risk.** Negligible: 3 images instead of 1 per figure and two more DOM elements per figure (16 figures, so about 50 composited layers). `plus-lighter` is supported in Safari 16.4+. Risk is low.
**Effort.** S for code, plus 4 to 8 image credits. **Impact.** High on the main complaint, medium overall: the figure stops being a cut-out, but the board is still a sheet in a void.

---

### Improvement B: A place to play. The board becomes an object in a room

**What changes visually**
- The board gets mass: a 40 to 60 px thick plinth of dark carved walnut and bronze under the painted top (visible in the chase view as the board's edge), standing on a heavy table surface that runs to the horizon.
- Beyond each world, on the horizon, you see where that world leads. Behind the Wilds: a misty ancient forest at dusk. Behind the Observatory: a vaulted dome of brass instruments under a night sky. Behind the Archive: towering shelves in candlelight. Behind the Vaults: a deep stone hall with a dim gold gate. When the chase camera looks along the road into a world, that world rises on the horizon. This is the "inside the game" feeling of the old 3D version, without leaving the painted look.
- The black void and the floating dust specks are gone. The overview shows the board on the table with a soft vignette and candle light that warms and dims slowly (one 6-second ease, not a flicker).

**Technical approach (CSS 3D)**
- Plinth: four `div` faces under `.rls-board` (`transform: rotateX(-90deg)` at each edge, height 50 px) textured with one tiling walnut and bronze strip. Below them goes a large floor `div` (`translateZ(-50px)`, 6000x6000 px) with a radial dark-wood texture and `mask-image` fading to black at the edges.
- Horizon: four backdrop panels of about 3000x1500 px each, standing upright (`rotateX(-90deg)`) at a distance of about 2600 px from the centre on the four sides, like a box with no lid. Each panel's left and right thirds fade to near-black through `mask-image`, which hides the corners where two panels meet. They only become visible when the tilt goes above about 40 degrees. In the overview they are below the frame, so they cost nothing visually.
- Stage background: replace the radial gradient with the same dark colour as the panels' sky, so the edge of the frame is invisible.
- Move `.rls-fx` particles into the world (see D) or keep them on the board area only. Specks floating in the sky go.

**ChatGPT prompts**

*Prompt B1-B4: four horizon backdrops, one request each.* Attach: `board_v5.webp` (style reference) and, for B2 to B4, the finished B1 (consistency reference).
```
[Paste the STYLE BLOCK from docs/hidden-realms/HIDDEN_REALMS_MASTER_STYLE.txt here]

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
*Prompt B5: plinth and table texture (one request).* Attach `board_v5.webp`.
```
[Paste the STYLE BLOCK here]

Create ONE image, 1024 x 1024 pixels: a flat, evenly lit, SEAMLESSLY TILEABLE texture of very dark hand-oiled walnut wood with fine straight grain running left to right, subtle wear, no knots, no large features. Viewed straight on, no perspective, no shadow, no vignette, uniform brightness from edge to edge so it can repeat without visible seams. Do NOT include: text, objects, borders, frames, light spots.
```
(The bronze edge band of the plinth is drawn in code as a gradient; it needs no picture.)

**iPad performance and risk.** Four 1536x1024 WebP layers (about 6 MB decoded each) and one large floor layer. Safari composites them well, but large CSS 3D layers at a steep tilt can show seams or z-fighting where they meet. Risk is medium. Keep the panels upright and the floor slightly below the board (`translateZ(-52px)`).
**Effort.** M (code S plus about 5 image credits). **Impact.** Very high: this fixes the "sheet in the void" look and gives the chase view a reason to exist.

---

### Improvement C: Living worlds. Pop-up landmarks and quiet ambience

**What changes visually**
- The four landmarks (the great tree, the armillary sphere and observatory dome, the archive towers, the vault gate) stand up out of the board like pieces of a premium pop-up diorama. They are painted cut-outs placed upright in the outer corners. The painted floor under them keeps only its ground (moss, star-chart mosaic, library tiles, cracked ember stone). In the chase view they now rise against the horizon at the right height, not lying flat and upside down.
- Each world moves a little, on the master-style rule "magic is discovered, not advertised": the armillary rings turn very slowly (one turn every 90 seconds), the tree's leaves sway, the ember cracks in the Vaults pulse once every few seconds, and one or two archive windows warm and cool like candlelight. Nothing sparkles all the time.
- The active player's world wakes: its landmark lights a little brighter, its ambience comes up in the mix, and the edge of its corner of the board gets a thin warm light that travels round the rim. This replaces the generic "Anna's turn" pill as the main turn signal.

**Technical approach (CSS 3D)**
- Landmarks: an `<img>` per corner, child of `.rls-board`, `transform-origin:50% 100%`, with a Y-axis billboard: `rotateX(-90deg) rotateY(calc(var(--r)*1deg))`. It stands upright and only turns around its vertical axis, the classic "HD-2D" diorama technique. Optionally use 2 or 3 depth layers per landmark (front foliage or railing, main body, back) at different depths for parallax.
- Motion: the armillary ring is a separate cut-out layer with `rotate()` driven from `loop()`. Ember pulse: the floor canvas gets a second, pre-drawn "ember mask" layer whose opacity is animated. Lamps: small `radial-gradient` divs with a slow opacity ease. All of this only animates transform and opacity, which the GPU handles.
- Clean board: needs a board v6 without the landmarks (see the prompts and the alignment risk below).

**ChatGPT prompts**

*Prompt C1: clean board v6 (edit, one request).* Attach: `_Source_Material/realms/board_v5.webp` (the image to edit) and `_Source_Material/realms/layout_guide.png`.
```
EDIT the first attached image. Keep EVERYTHING exactly as it is (same size, same 15 x 15 grid, the same arms, slabs, seams, round plates, centre compass, frame and colours, pixel-aligned to the second attached layout image), with ONE change only:
In the OUTER corner of each of the four worlds, REMOVE the tall landmark and replace it with the matching flat ground, seen from directly above:
- top-left Enchanted Wilds: remove the great tree; replace with mossy forest floor, roots fading into the moss, ferns lying flat, small stones.
- top-right Celestial Observatory: remove the armillary sphere, the domed building and the large instruments; replace with a dark stone floor inlaid with a fine gold star-chart mosaic and constellation lines.
- bottom-right Grand Archive: remove the towers, the buildings, the open book and the globe; replace with a floor of old blue-grey stone tiles with brass inlay lines and a few scattered parchment pages lying flat.
- bottom-left Forgotten Vaults: remove the gates, stairs and towers; replace with dark charcoal stone floor with fine glowing ember cracks and a few small red crystals lying flat.
Everything must be strictly top-down and flat (no height, no perspective, no tall objects). Do NOT add discs, circles, text or pieces. No magenta.
```
Honest risk: ChatGPT often redraws the whole picture when editing, which can move the grid by a few pixels. Check the result against `layout_guide.png` before using it. If it moved, crop and scale it back with the existing `AX` grid, or accept that the painted landmarks stay and use the cut-outs only as an overlay in the chase view (fade them in above 35 degrees of tilt).

*Prompt C2: landmark cut-out sheet (one request).* Attach `board_v5.webp` (the landmarks to match) and the master style PDF page if you like.
```
[Paste the STYLE BLOCK here]

Create ONE image, 1536 x 1536 pixels, square, divided into a 2 x 2 arrangement (no lines, just four objects with generous magenta space between them). Flat pure magenta background #FF00FF everywhere, no gradient, no floor, no shadows on the background.
Each object is a free-standing LANDMARK from the attached board, painted as a cut-out for a pop-up diorama, seen from a camera 20 degrees above the ground (low three-quarter view), standing on a small irregular patch of its own ground (about 1/4 of the object's width deep) that ends in a clean edge:
TOP-LEFT: the ancient great oak of the Enchanted Wilds: massive gnarled trunk, spreading roots, a broad canopy of deep green leaves with soft amber light inside it, moss and ivy.
TOP-RIGHT: the Celestial Observatory: a small domed observatory tower of dark stone and brass with warm windows, and beside it a large antique armillary sphere of brass rings on a carved stand.
BOTTOM-LEFT: the gate of the Forgotten Vaults: a heavy arched stone gateway with dark iron doors and aged gold details, ember glow at its threshold, a few red crystals at its foot.
BOTTOM-RIGHT: the Grand Archive: a cluster of three slender gothic library towers of blue-grey stone with warm lit windows, an open ancient book on a lectern in front of them.
Same light for all four: warm key light from the upper left, soft ambient occlusion at the ground. Each object roughly the same height (about 40 % of the image height). Photoreal painterly concept art, adult and elegant.
Do NOT include: text, people, creatures, game pieces, frames, magenta tint on the objects, glow spilling onto the background. Keep the magenta 100 % flat so it can be cut out.
```
*Optional prompt C3: armillary rings as a separate layer.* Same style, magenta background, "only the brass ring assembly of the armillary sphere, without its stand, front view, 1024 x 1024" so the rings can turn in code.

**iPad performance and risk.** Four to eight more image layers, animated only through transform and opacity: cheap. Risk is in the art: the cut-out lighting must match the board. Use the same light wording as A1.
**Effort.** M (code S/M plus 2 or 3 image credits). **Impact.** High: this is what makes the board feel like four worlds and not one painting.

---

### Improvement D: The die and the moments. Proportion, physics and adult effects

**What changes visually**
- The die is thrown into the world. It tumbles onto the centre compass from the current player's corner, in the board's perspective, with a real shadow, and comes to rest at about 0.8 of a field wide (a little shorter than a figure). Proportion problem solved.
- The material fits the realms: dark polished obsidian with antique-gold inlaid pips and bevelled edges, or aged bone-ivory with gold pips. Take one; I recommend obsidian and gold, because it reads on the bright compass. The 1 is a small gold sun, the 6 two rows of tiny gold stars. On a 6, the inlay glows briefly in the current player's colour.
- Effects follow one grammar of light and stone, not confetti. A step leaves a short-lived light in the socket (from A). A knock-off is a heavy shock: dust rising off the slab in the world, a ring of the attacker's colour running across the stone, a short low-frequency thump. The win is a slow bloom: the winner's world lights up corner to corner, its landmark glows, warm motes rise slowly in that quadrant only. No pink or cyan.
- The shouts are set in Cormorant Garamond SC, letter-spaced, in the world's colour with a thin gold hairline above and below, fading in and out (no scale-bounce). Fix the missing `@font-face` (one line). The text can stay as it is.
- Sound design (see the table below) replaces the oscillators.

**Technical approach**
- Die: move `.rls-die` from the root overlay into `.rls-board` so it shares the camera (`transform-style:preserve-3d`). Animate a board-space position (from the player's corner to the compass), a `translateZ` lift arc and cube rotations from `tween()`, and add a flat shadow under it whose blur and size follow the lift. Size it as `S*.8` board px (not `fit()*165`). Faces become 6 small WebP textures, or stay as CSS with a gold pip gradient on a near-black face (`background: radial-gradient(...)`, `box-shadow: inset 0 0 0 3px #3a2c12`).
- Particles in world space: draw dust and light motes in board coordinates (DOM sprites under `.rls-board` with `--lift`), or keep the canvas but project with the existing `boardToScreen` and drop anything outside the board's footprint.
- Shout: `@font-face{font-family:Cormorant;src:url(assets/realms/CormorantGaramond.woff2);font-weight:300 700}` in the app CSS, then `font:600 clamp(28px,6vw,64px)/1 Cormorant; letter-spacing:.12em; font-variant:small-caps; text-shadow:0 0 24px rgba(0,0,0,.8)`.
- Sound: replace `tone()` calls with a small sample player (decode once with `AudioContext.decodeAudioData`, play with ±3 % playback-rate variation, all through one `ConvolverNode` for a stone-hall reverb). The files go in `assets/realms/sfx/` as `.m4a` (AAC plays everywhere on iOS) and are added to `sw.js` for offline play.

| Event | Today | Proposed sound |
|---|---|---|
| Die thrown | 4 square-wave blips | 3 or 4 recorded throws of a heavy die on stone or wood, chosen at random |
| Figure step | Triangle blip rising in pitch | A soft "tok" of crystal on stone, 3 variants, rising slightly over a move |
| Field lights | none | A very quiet glass shimmer, high-passed |
| Knock-off | Sawtooth 120→40 Hz | A deep stone thud, a short glass ring and an air whoosh for the flight home |
| Power woken | 4 triangle notes | A world motif: Wilds wooden chime, Observatory brass bell, Archive page whoosh with a low choir note, Vaults iron latch and coin rush |
| Win | 7 triangle notes | A slow brass-and-strings swell, 3 to 4 seconds, plus the winner's world ambience louder |
| Ambience | none | 4 quiet loops (forest night, observatory clockwork, archive fire and pages, vault drone), the active player's world mixed up |

Sources: CC0 or royalty-free libraries the owner downloads (for example Sonniss GDC bundles or CC0 sounds on freesound). The project already has a sound pack (`_Source_Material/4_Blackwater_sounds`) and the workflow for it. I deliberately did not download anything.

**ChatGPT prompt D1 (die faces, one request, optional: the faces can also be made in CSS).** Attach `board_v5.webp`.
```
[Paste the STYLE BLOCK here]

Create ONE image, 1536 x 1024 pixels, showing SIX separate square DIE FACES arranged in a 3 x 2 grid with flat magenta #FF00FF gaps between them. Each face is a perfectly square, flat, straight-on view (no perspective), of dark polished OBSIDIAN with softly bevelled edges, and pips inlaid in antique gold:
face 1: a single small engraved gold sun in the centre;
face 2 to 5: classic die pip layouts as round gold inlays with a fine engraved rim;
face 6: two columns of three small eight-pointed gold stars.
Even, soft light from the upper left, very subtle reflections, no cast shadow. Luxurious, adult, museum-quality craftsmanship.
Do NOT include: numbers, letters, text, borders around the grid, any other objects.
```

**iPad performance and risk.** Low. The die is already a CSS cube, and the move into board space keeps it to 6 faces plus a shadow. A few small samples come to under 1 MB.
**Effort.** S/M. **Impact.** Medium-high: the die and the sound are touched every turn.

---

### Improvement E: The frame. A Realms table screen, not the app's generic table

**What changes visually**
- The board takes the screen. On the iPad in landscape the stage is full height, and the game bar becomes a thin translucent strip over the top edge (title left; rules, sound and quit as engraved line icons on the right).
- The players sit at their worlds: four small brass seal plaques sit at the four outer corners of the stage, next to their world. Each shows the avatar in a bronze ring, the name in Cinzel, and four tiny gem sockets that fill as figures reach home. The active player's plaque is lit and the others are dimmed. This replaces the pill strip and the "Anna's turn" bar.
- The Roll control is the die itself, resting in a small engraved brass dice tray at the bottom-right of the stage (the bottom-left for left-handed play is a later setting). Tap the die to throw it. The full-width gold bar goes away. On the phone in portrait the tray sits centred under the board.
- The hint text becomes one short engraved line under the board ("Roll a six to bring a figure out: 2 tries left"). Reactions collapse into one round button that opens the emoji tray.
- Emoji icons in the Realms chrome (🗡️ 🎥 🎲) are replaced by four small line icons drawn in SVG in the same engraved style: a camera eye for the chase view, a book for the rules, a speaker, a door.
- The screens around the game get their own look. Setup and lobby: a hero cut from the intro cover (not the green card room), and the colour swatches become the four world seals with gem centres. Match end: "The Realms" layout, with the winner's world painting cropped from the board as the banner, the four figures standing home, knock-offs and Revenges per player (already counted in `g.cap`/`g.rev`), and no "Cards played" or "Rounds won".
- Fix the stray hard-edged light rectangle next to the intro cover (20). Show only one hint line at a time (18).

**Technical approach**
- `rRealmsTable()`: put the game bar, plaques and tray as absolutely positioned children over `#rl-stage`, and set `#rl-stage{height:calc(100dvh - 64px - env(safe-area-inset-bottom))}`, so it is no longer `100dvh - 330px`. Keep the same `data-a="rlroll"` action on the tray die, so the app logic does not change.
- `fit()` already scales the board to the stage, so a bigger stage automatically means a bigger board: on the iPad in landscape the figures go from 14x27 px to about 24x46 px with no other change. **This is the cheapest high-impact fix in this document.**
- The results screen needs a `game.id==='realms'` branch in the shared match-end renderer.

**ChatGPT prompt E1 (UI parts sheet, one request).** Attach `board_v5.webp` and `docs/realms-review/11_ipad_landscape_overview.jpg` (context).
```
[Paste the STYLE BLOCK here]

Create ONE image, 1536 x 1024 pixels, flat pure magenta #FF00FF background, showing these separate game-interface pieces with generous magenta space between them, all straight-on (no perspective), same warm light from the upper left, same materials (dark aged bronze, antique gold hairlines, dark polished stone):
1. FOUR small horizontal PLAYER PLAQUES (each about 420 x 120 px), dark stone with an engraved bronze frame, a round empty bronze ring on the left for a portrait, an empty dark area for a name, and on the right FOUR tiny empty round gem sockets in a row. Each plaque has ONE small inlaid gem at its top centre: emerald, citrine, sapphire, ruby. Otherwise identical.
2. ONE DICE TRAY seen straight from above: a shallow square tray of dark walnut lined with deep burgundy felt, with an engraved brass rim, about 300 x 300 px, empty.
3. ONE thin ornamental DIVIDER LINE in antique gold, about 900 x 40 px, with a tiny star in the centre.
Do NOT include: text, letters, numbers, portraits, dice, game pieces, magenta tint on the objects.
```

**iPad performance and risk.** None. Risk is in the app's shared layout: other games use the same `.game-bar`, so scope every change under `.game-realms`.
**Effort.** M (S for the full-height stage alone). **Impact.** High: the board gets about 70 % more pixels and the screen reads as one designed object.

---

### Improvement F (bold): Real 3D. The painted board as a WebGL diorama

**What changes visually**
- The whole stage is one WebGL scene. The painted board is a real 3D slab with a carved plinth, lying on a table in a dark hall whose four horizon backdrops (B) surround it. The 72 fields are real recessed sockets in the stone (geometry, not paint), catching light on their rims.
- The figures are true 3D gem figures: a lathe body with a faceted gem material that catches the light and sparkles as the camera moves, and a dark bronze base. They cast real shadows on the stone and are lit by the same light as the board. Perspective, proportion and the die problem are solved because everything shares one camera.
- The landmarks (C) stand up as Y-billboarded painted cut-outs (the "HD-2D" look: painted 2D in a lit 3D world), or later as simple modelled shapes with painted textures.
- The camera can do what the old 3D did: a low chase behind the figure at 20 to 30 degrees, a slow overview orbit at idle, a dramatic pull-back on a knock-off, and an optional drag to look around.
- Light is real. A warm key light plus an emissive "lit field" that actually lights the figure standing on it (a `PointLight` per lit field, 2 or 3 at most at once). A cheap fake bloom: sprite halos, no post-processing.

**Technical approach**
- Vendor three.js locally: `assets/vendor/three.module.min.js` (r16x, about 680 KB minified, about 170 KB over brotli/gzip), added to `sw.js`. This fits `script-src 'self'`. No `eval` and no worker blobs are needed. Do not take r128 from a CDN again.
- Board: `BoxGeometry(18, 0.5, 18)` with the painted board as the top texture (needs a 2048 or 4096 version; upscale v5 or v6 with a good upscaler, then 2048 WebP is enough for iPad memory). Make a normal map from the painting's luminance with a small Sobel script (Python, offline), so seams, plates and stone pick up the light. Sockets: 72 `CylinderGeometry` rings merged into one `BufferGeometry` (one draw call), with the socket floors as a dark stone material.
- Figures: `LatheGeometry` from a 12-point profile with `flatShading:true` and 10 radial segments, which gives facets for free. Material: `MeshStandardMaterial({color, metalness:.1, roughness:.08, envMap, emissive: colour*.15})`, or the cheapest gem look, `MeshMatcapMaterial` with a gem matcap per colour (Prompt F1). Bronze base: matcap or standard metal. 16 figures with instancing come to 2 to 4 draw calls.
- Shadows: one `DirectionalLight` with a 1024 shadow map, PCF soft, covering only the board area. On older iPads, fall back to blob shadows (sprites).
- Die: `BoxGeometry` with bevel (`RoundedBoxGeometry` from three's examples, copied in locally) and the D1 faces, thrown along a scripted arc (no physics engine needed; a hand-made tumble with 2 bounces looks better and is deterministic for online replay).
- The `RLS` API stays identical. `posOf()` converts board px to world units, and `move`, `knockOff`, `power` and `win` keep their `tween()` choreography and only set Object3D positions in place of DOM styles. The CSS stage stays as a fallback when `WebGLRenderingContext` is missing or the context is lost (`webglcontextlost`).
- Frame budget for iPad: `setPixelRatio(Math.min(devicePixelRatio, 1.5))`, about 40 draw calls, textures at 2048 max (the board 2048², 4 backdrops 1536x1024, landmarks 1024²), about 60 MB of GPU memory. Render only while something moves; when idle, draw at 10 fps or stop, which matters for battery and heat on long family evenings.

**ChatGPT prompt F1 (gem and metal matcaps, one request).** No attachment needed (or attach `pawn_v2.webp` for colour feel).
```
Create ONE image, 1536 x 1024 pixels, black background (#000000), showing SIX perfect SPHERES in a 3 x 2 grid, each sphere exactly the same size (about 420 px diameter), perfectly round, centred in its cell, nothing touching. These are material studies (matcaps) for a 3D renderer, photographed in the same studio:
row 1: a faceted cut EMERALD sphere; a faceted cut CITRINE sphere (warm honey-gold); a faceted cut SAPPHIRE sphere (bright royal blue).
row 2: a faceted cut RUBY sphere; a sphere of DARK AGED BRONZE with a soft satin sheen; a sphere of DARK POLISHED STONE (near-black with a faint warm reflection).
Lighting identical for all six: one large warm softbox from the upper left, a small cool rim light from the right, a faint warm bounce from below, inner glow and sparkle in the gems, crisp facet reflections. Photoreal, no stylisation.
Do NOT include: text, labels, shadows, floor, reflections between spheres, background gradient, any other objects.
```

**iPad performance and risk.** Medium. three.js with one shadow map and about 40 draw calls runs at 60 fps on any A12-or-newer iPad, and the old prototype already ran with shadows on the family iPad. The risks are memory spikes when textures decode (keep 2048 max, create textures once and dispose of them when leaving the game), a lost WebGL context when switching apps (handle `webglcontextlost` and rebuild), and heat if it renders every frame (render on demand). The other real risk is scope: the existing tests check the DOM stage (`RLS.mounted`, the shout, the arrow), so plan a test pass.
**Effort.** L (a vertical slice in 1 or 2 sessions, full parity with all effects and powers in about 5 to 8 sessions). **Impact.** Highest. It removes the root cause (two dimensions mixed in one picture) and gives back the "inside the game" feeling.

---

## 4. Honest comparison: the quick path (A to E) versus real 3D (F)

| | A to E in the CSS stack | F: WebGL diorama |
|---|---|---|
| Fixes the figure on the board | Mostly. Sprites from three heights, with shadows and a reflection. A sprite still cannot react to light, and consistency across ChatGPT renders is never perfect. | Completely. One camera, one light, real shadows; gems sparkle as you move. |
| Die and figure proportion | Fixed by moving the die into board space | Fixed by construction |
| "Inside the game" feeling | Good with B and C (the horizon panels, the pop-up landmarks), but the camera must stay above about 25 degrees or the CSS layers show their flatness | Very good. A low camera, free orbit, depth |
| Image credits | About 15 to 20 (figures x4 with retries, backdrops, landmarks, UI) | About 8 to 10 (matcaps, backdrops, landmarks, die, optional clean board): the figures need no art |
| Code risk | Low. Small, testable steps in the existing file | Medium. A new renderer behind the existing API; the CSS stage stays as a fallback |
| iPad risk | Low (many composited layers, but simple) | Medium (memory and heat; handled with on-demand rendering and 2048 textures) |
| Future value | Limited: every new effect fights the 2D/3D seam again | High: new powers, creatures and camera moves become ordinary 3D work |
| Effort | About 6 to 9 sessions for A to E | About 6 to 10 sessions, plus B, C, D, E art that is needed either way |

My honest view: A is a strong fix for exactly the complaint, but it is a patch on a structure whose root problem is a flat picture plus tall objects plus a moving camera. Because the stage API is already a clean seam, three.js has already run well on the family iPad, and the owner has said they loved the 3D feel, **F is the better long-term investment**. Improvements B, C, D and E are needed in both cases. Their art (backdrops, landmarks, die, UI parts) works in CSS and in WebGL alike, so nothing is wasted whichever way the slice test turns out.

---

## 5. Recommended roadmap (in order)

1. **E, part 1 (S, no art): a full-height stage.** Change `#rl-stage` to nearly full height and move the chrome over the stage. The board and figures grow by about 70 % on the iPad straight away. Also fix the missing Cormorant `@font-face`, the double hint line and the stray light rectangle on the intro.
2. **F vertical slice (S/M, no art credits): `prototypes/realms-webgl-slice.html`.** Vendored three.js, the current `hr_board.webp` on a thick slab, merged socket rings, lathe gem figures with standard materials, one shadow-casting light, one chase move. Measure on the family iPad: fps over 2 minutes, warmth, memory (Safari Web Inspector). Show it to the owner next to the current version.
3. **Decision.** If the slice holds about 50 to 60 fps and the owner prefers it, go F. If not, go A: generate the figure sheets (A1 green first, as the pilot) and do the sockets, the glow and the shadows in CSS.
4. **B: a place to play.** Generate B1 (the Wilds backdrop) first as the pilot, check it in the chase view, then B2 to B4 and B5.
5. **D: the die, the moments and the sound.** The obsidian and gold die (D1 or CSS), the light-and-stone effect grammar, the sample-based sound, the world ambiences.
6. **C: living worlds.** The landmark sheet C2, then the clean board C1 (check the grid alignment), then the slow ambient motion and the waking of the active world.
7. **E, part 2: the Realms screens.** The player seal plaques and dice tray (E1), the Realms setup hero, a Realms match-end screen with knock-offs and Revenges.
8. **F to full parity** (if chosen in step 3): all powers, knock-off, win, online replay, the CSS fallback, a test pass, and a version bump of `APP_BUILD` and `sw.js` with the vendored library in the cache list.

## 6. The single best first step

**Build the WebGL vertical slice (roadmap step 2) and play one move on the family iPad.** It costs no image credits, does not touch the app, and answers the one question that decides everything else: does a real 3D board with true 3D gem figures, using the painted picture as its surface, run smoothly on the iPad and feel like being inside the game again? If it does, the figure problem disappears at its root, not under another layer of sprites. If the owner wants a visible improvement in the live app the same day, do the full-height stage (step 1) alongside it: it is one CSS line and a few moved elements, and it makes everything on the board bigger at once.
