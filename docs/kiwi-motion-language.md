# Histórico visual do GeoKiwi

Este arquivo reúne os desenhos anteriores da página inicial e os respetivos prompts. A cena noturna atual usa `src/night/NightBackdrop.jsx` e `src/night/night.css`. As instruções de arte abaixo aplicam-se apenas às versões históricas.

## Homepage illustration

Asset: `public/art/kiwi-explorer-banner-v1.png` (2172 × 724).

AI-generated illustration, based on the user's chosen concept 04. A muted pixel landscape with a kiwi and compass on the left, a river valley, and a small distant globe on the right. Warm cream, sage, olive and dusty blue. The center and sky are intentionally open for the real HTML title, which retains its typing animation and reduced-motion support. There is no baked-in text. The separate right-hand SVG map was removed. Mobile preserves the whole landscape at the bottom of the banner; dark mode applies a contrast overlay.

Generation brief: single ultrawide 3:1 pixel-art website hero, no lettering, no numbers or UI. Bottom landscape with kiwi bird and compass left, wooded hills and winding river, small Earth globe behind mountains right; upper and central 60% calm pale cream sky. Restrained desaturated palette and crisp pixel edges. No neon, no watermark, no giant right-hand map.

## Islands homepage theme

The selected islands proposal is now the homepage scene. The original KiwiMark logo and wordmark are preserved. A fixed backdrop stays continuous behind expanded category content; opaque panels preserve readable game options. Games and their maps have their own backgrounds. Day/night contrast follows the existing theme setting.

### Assets

- `public/art/kiwi-islands-v1.png`: desktop panorama (1536 × 1024).
- `public/art/kiwi-islands-mobile-v1.png`: mobile composition (1086 × 1448).
- Responsive image preloads in index.html start only the matching image download.

Both raster assets were generated with the built-in image generation tool. Kiwi always means fruit. The selected comparison was the style reference; no generated UI or lettering is used in the real interface.

### Icon system

`src/components/pixel-icons.js` defines the shared 16px palette, illustrated SVG paths and stepped control glyphs. `Icon.jsx` uses this one library in categories, game cards, previews, settings and game buttons. The original KiwiMark implementation is retained verbatim. These are editable code-native icons, with no external image requests.

### Future background choices

`HomeBackdrop.jsx` owns the responsive scene; `src/islands.css` owns its treatment. The menu has `data-background="islands"`. Other choices can be added here later without touching game state, scores or map rendering. No theme selector has been added yet.

### Desktop generation prompt

Use case: stylized-concept.
Asset type: final full-page website background illustration, not a mockup.
Reference: ONLY concept 02 ILHAS in the MIDDLE panel of the reference board. Re-create its continuous illustrated archipelago as ONE standalone scene with NO UI, NO lettering, NO logo, NO title, NO panels or cards, NO borders. Do NOT reproduce the comparison board.
Primary request: approved GeoKiwi kiwi-FRUIT island background, expanded to fill the whole website. Kiwi means fruit: visible cut green kiwi with cream center, radial tiny black seeds, thin brown skin, a whole brown kiwi, a small folded map and soft explorer hat resting on a lower-left grassy island. Absolutely NO kiwi birds or other animal mascots.
Composition: landscape 3:2 panorama. Upper 28% pale warm cream sky, calm empty central sky for real HTML title. Distant softly drawn blue-grey mountains near horizon, a SMALL decorative Earth globe on far upper right among distant mountains. Calm desaturated dusty-blue sea through the central and lower page. Small pine-covered islands along left and right margins, a tiny lighthouse on a mid-left island, one small cream sailboat near lower-right, rocky grass-framed lower corners. Kiwi fruit and map visible toward the lower-left foreground, not huge. Preserve focal objects within central 85% so minor responsive cropping works. Centre 60% predominantly quiet open sea, sufficient clear space for webpage cards. Scene flows continuously from sky through mountains to sea and islands all the way to bottom, no banner seam.
Style: detailed but restrained crisp pixel art, square pixel edges, warm beige, muted sage/olive, soft brown, greyish blue. Same subdued palette and cosy geography exploration mood as the reference middle panel. No neon, no bright turquoise, no photographic texture, no gradients pretending to be pixel art, no watermark, no text of any kind. Output only the finished landscape artwork.

### Mobile generation prompt

Use case: style-transfer. Asset: final MOBILE version of the approved GeoKiwi island background.
Adapt the reference scene to a tall portrait 3:4 composition, not a website mockup. Keep its exact subdued crisp pixel-art style, pale cream sky, dusty grey-blue ocean, small pine-covered islands, mountains, tiny lighthouse, small sailboat, kiwi FRUIT and folded map. Absolutely no birds or animal mascots.
Recompose, do not stretch: the upper 32% is mostly empty warm cream sky for real HTML title, a small Earth globe by distant mountains at upper right, central 45% predominantly quiet sea for cards. The small lighthouse sits at left edge at mid-height, sailboat right. At the BOTTOM left place the recognizable whole brown kiwi and cut green kiwi fruit with pale centre and black seeds, hat and folded map among grass, flowers and rocks, all comfortably inside the frame so it is visible on a narrow phone. Crisp restrained pixels, same palette and landscape as the reference, no new major objects. Continuous artwork fills whole canvas. NO UI, NO lettering, NO logo, NO title, NO cards, NO watermark, NO frame.

## Animated scene, kiwi map answers and languages

The islands scene now surrounds the home page, statistics, dialogs and final results. During actual map gameplay its animation is paused and hidden behind the map. Background layers never receive pointer events. CSS animation also stops for reduced-motion preferences, and the scene pauses while the browser tab is hidden.

### Art and movement

- `public/art/kiwi-islands-v2.png`: desktop background with the static boat removed.
- `public/art/kiwi-islands-mobile-v2.png`: matching phone composition.
- `HomeBackdrop.jsx` and `scenery-motion.css`: editable pixel SVG sailboat, gentle waves, flying seabirds and swaying ferns. Fern branches move independently with offset phases for a gentle breeze. The walking kiwi bird was removed; the kiwi fruit remains the brand and logo.

`AnimatedScenery.jsx` animates the existing PNG artwork with a small local WebGL effect: slow cloud drift, 1–2 pixel foliage movement, moving water ripples and shimmer in the existing pale reflections. The globe, kiwi fruit, islands and buildings stay anchored. Desktop and mobile use their own artwork coordinates. It draws at 20 fps with a bounded buffer, stops behind active maps/in hidden tabs, respects reduced motion and falls back to the original image if WebGL is unavailable. No new assets or services are requested.

Both raster edits used the built-in image generation tool. Final edit prompt (applied separately to the desktop and mobile originals):

> Use case: precise-object-edit. Edit target: the approved GeoKiwi background. Change ONLY the small cream sailing boat on the sea at the right: remove the entire boat, sails and its immediate wake and fill that small region with matching calm pixel-art sea and existing wave colors. We will draw an animated boat in real HTML/SVG at runtime. Keep everything else unchanged: original framing and aspect ratio, cream sky, globe, all mountains/islands/lighthouse/grass/kiwi fruit/map/hat, same low-saturation palette, same crisp pixel texture. Do not add text, UI, birds or other objects. Return only this same background with that little boat removed.

### Map texture

`KiwiMapTexture.jsx` supplies a shared SVG pattern for flat maps, globe, municipalities and US states. Correct answers get green flesh, small seeds, a subtle pale centre and a brown boundary. The pattern stays at a comfortable screen size during zoom. Wrong answers keep their red fill, and the municipality correction stays yellow. Patterns have unique IDs per map, including result maps.

Initial world framing is only slightly closer: 1.1× on the flat map and 1.08× on the globe. Region-specific and automatic country zooms are preserved.

### Facts and language

`src/data/kiwi-facts.js` contains at least 100 distinct PT/EN facts exclusively about kiwifruit, with individual primary-source links. Bird facts are excluded. `KiwiFacts.jsx` rotates them every 12 seconds, with previous, next and pause controls. Rotation pauses while reading/focusing, while the tab is hidden, and for reduced-motion preferences.

`src/i18n/` holds the PT/EN interface catalog, display names, context and shared JSX text-rendering adapter. Language is stored separately from game progress in `geokiwi.locale.v1`. Inputs, country IDs, answer IDs, queues and storage keys are preserved. English country and capital names remain accepted answers. No translation API or backend is needed.

### Shore wash and foreground leaves

`scenery-masks.js` derives a small coastline-distance texture from the actual desktop/portrait artwork. Broad land patches seed the distance field; thin bright reflection streaks surrounded by water do not become islands. Animated foam crests approach the shoreline and fade/recede along its contours. Warm olive foliage is now included, and the motion mask expands slightly beyond leaf silhouettes. The protected fruit/map area is narrower so it does not freeze the surrounding foreground plants. Fruit, map, lighthouse and rock details remain anchored. The existing reduced-motion, hidden-tab and active-game pauses still apply.

### Visibility resume and timing correction

A reproduced live bug left the canvas loop stopped after a tab was hidden and shown: the visibility listener read the previous React `hidden` prop before that state update completed. The canvas now reads `document.hidden` directly. Visibility, page-show, focus and browser-resume events synchronize one shared loop without duplicating it. The clock now uses actual elapsed time between frames; its former 100 ms cap made clouds and waves run slowly on low-frame-rate renderers. Hidden time remains excluded, and reduced-motion/active-game pauses are preserved. Regression tests cover immediate resume, repeated events, low-frame-rate speed and cleanup.

### Continuous cloud stream

Clouds now have a separate transparent texture extracted from the existing artwork. A static parchment-sky sample clears the original high cloud layer; the mountains, low mist and globe remain fixed. Cloud sampling wraps horizontally at a constant 2.1 source pixels per second, preserving the former doubled peak speed without easing, stopping or reversing. Transparent texture borders prevent a visible seam as the pattern repeats. The same source artwork supplies desktop and mobile clouds, with no new download. Tests cover constant direction/speed, wrap continuity, transparent sky/tile edges and globe protection.
