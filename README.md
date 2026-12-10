# Aarav and Meera: an invitation box that opens as you scroll

A mobile-first wedding e-invitation built with plain HTML, CSS and ES modules
and [three.js](https://threejs.org/). There is no build step, no stock photos
and no video. It is a calm product shot of one physical object: a velvet
invitation box with gold foil, a wax seal and a set of printed cards inside.

Live: https://iamyogeshmalkani.github.io/wedding-invite/

## The scroll, stage by stage

| Scroll | What happens |
|--------|--------------|
| Closed | A maroon velvet box on linen, a foil Ganesh in a jharokha arch, a wax seal and a tassel. |
| Opening | The seal cracks, the lid lifts and slides aside, and the tissue folds back. |
| Card 1 | The invitation card rises and settles: invocation, shloka, blessings, hosts, the couple with their parents, muhurat, venue and the welcome line. It has a laser-cut jaali edge. |
| Cards 2 to 6 | Haldi, Mehendi, Sangeet, Shaadi and Reception rise in turn. The previous card slides to a growing pile. Each has its own line-art vignette in a jharokha arch. |
| Last card | The countdown, the map link and "Add to calendar" appear under the card. |
| Back up | Scrolling back reverses everything: cards return to the box, the lid comes back, the seal reappears. |

Everything is a pure function of one number, so the sequence plays in reverse
without any extra code.

## Run locally

ES modules and import maps need HTTP, so `file://` will not work.

```bash
cd wedding-invite
python3 -m http.server 8080      # then open http://localhost:8080
```

The first load needs a network: three.js comes from unpkg and the fonts from
Google Fonts.

| URL parameter | Effect |
|---------------|--------|
| `?guest=Priya%20Sharma` | Adds "Dear Priya Sharma," at the top of the invitation card. Inserted as text, never HTML. |
| `?quality=low\|mid\|high` | Forces a performance tier, for testing. |
| `?debug=1` | Keeps the drawing buffer and hides the hidden text. `&t=1.7` freezes the timeline at that point. In the console, `__invite.setT(n)` and `__invite.sheet([t, ...], w, h)` jump or render several points at once. |

## Edit your content: only `js/config.js`

Look for `>>> EDIT <<<`.

| Setting | What it does |
|---------|--------------|
| `meta`, `locale` | Page title and description (also edit the static tags in `index.html`), and the date format. |
| `couple.first`, `second`, `monogram`, `families` | Names, the monogram on the lid and loader, and the footer. |
| `couple.groom`, `couple.bride` | `grandparents` (blessings line), `parents` (hosts, and the "son of" line) and `relation` ("son of", "daughter of", or any wording). |
| `wedding.date`, `wedding.utcOffset` | The countdown target, the muhurat line on the invitation card, and the `.ics` times. |
| `venue` | Name, city, address and map link, printed on the invitation card. |
| `box.color` | `maroon`, `ivory` or `emerald`. Edit `boxPresets` at the bottom of the file to change velvet, foil, lining, wax or linen colours. |
| `story.intro` | `invocation`, the two-line `shloka`, `title` (the lid and screen readers), `blessingsLabel`, `hostsLine`, `welcome` (the "Swagatotsuk" line and its names), `compliments` (optional "Best compliments from"), and the card `palette`. Leave a `names` list empty to hide that line. |
| `story.finale` | Countdown heading and a screen-reader title. |
| `events[]` | One card each: `id`, `name`, `localName`, `date`, `time`, `endTime`, `venue`, `address`, `mapUrl`, `dressCode`, `blurb`, `palette`, and an optional `vignette` (`haldi`, `mehendi`, `sangeet`, `shaadi`, `reception`). `blurb` is read by screen readers and shown in the no-WebGL view, not printed on the card. Add, remove or reorder freely; the last one is the closing card. |
| `events[].palette` | `{ paper, ink, accent, rule, frame }`: card stock, body text, names and dates, the gold foil, and the frame. |
| `music.url` | Leave `''` to hide the music button. |
| `ui.*` | Every label, for translation. |

The RSVP form and the share button were removed on purpose and are not part of
this version.

## How the cards are made

Every card face is painted in code onto two canvases of the same size.

1. A colour canvas: paper, a fine grain, matte ink and the foil colour.
2. A mask canvas: white wherever there is foil.

`js/gl/paper.js` turns the pair into a colour map, a combined roughness and
metalness map, and a normal map (a blurred mask gives the foil its raised edge,
plus paper grain that is damped on foil). The foil is therefore really metallic
and catches the moving environment light. The main card also gets an alpha map
for its jaali (lattice) edge.

The artwork is drawn from code too:

* `js/ornaments.js` builds the line art as SVG symbols: a cusped jharokha arch,
  one scene per ceremony (turmeric bowl and marigold garland, henna hands and
  cone, dholak with sticks and bells, mandap with fire and kalash, lantern with
  lotus and peacocks), a Ganesh halo and a mandala corner.
* `js/gl/art.js` rasterises those symbols with `loadSymbol`, stacks the text
  with a small layout engine (a column of centred items, scaled to fit), and
  draws the multi-line border with a running vine between the rules.
* Texture width scales with the device tier: 2048, 1536 or 1024 pixels.
* Fonts (Rozha One, EB Garamond, Mukta) are loaded, including the Devanagari
  subsets, before anything is painted.

Research behind the card conventions is in `docs/card-research.md`.

## How it is organised

```
index.html            page shell, import map, small icon symbols
css/styles.css        page chrome (loader, top bar, dock) and the no-WebGL cards
js/config.js          ALL editable content
js/content.js         turns config into card data for the canvases and the HTML
js/ornaments.js       line-art symbols (arch, vignettes, halo, corner)
js/main.js            boot, performance tiers, scroll to timeline, fallback
js/ui.js              loader, top bar, countdown, .ics, music, hidden HTML cards
js/input.js           pointer and device-tilt input
js/format.js          locale-aware date and time helpers
js/gl/choreo.js       the timeline: one number in, every pose out
js/gl/stage.js        renderer, environment, lights, linen backdrop
js/gl/box.js          base, lid, seal, tassel, tissue
js/gl/cards.js        card meshes and their poses
js/gl/art.js          card, lid and jaali painting
js/gl/paper.js        colour, roughness, metalness and normal maps
js/gl/scene.js        builds the scene and frames the camera
```

* **Rendering.** ACES tone mapping, a PMREM room environment, physical
  materials, a key spotlight with soft shadows on mid and high tiers.
* **Mobile.** The camera framing is computed from the aspect ratio, the map and
  calendar buttons are real HTML at least 44px tall, safe-area insets are
  respected and nothing overflows at 320px.
* **Fallbacks.** With no WebGL, or if the CDN fails, the same cards appear as
  stacked HTML. Screen readers always get the cards as text. With
  `prefers-reduced-motion` the hover, the light sweep and the tilt are off.
* **Performance.** Three tiers (`?quality=`), a device-pixel-ratio cap, an
  automatic drop in resolution if the frame rate stays low, and the loop pauses
  while the tab is hidden.

## Known limits

* The card does not flip to show a back side.
* On a phone held sideways the cards are small, because they are fitted to the
  screen height.
* The printed card text is not selectable; the same text is available to
  screen readers in the page.
