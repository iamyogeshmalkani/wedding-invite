# Aarav and Meera: an Indian wedding journey in scroll

A mobile-first wedding invitation built with plain HTML, CSS and ES modules and
[three.js](https://threejs.org/). There is no build step and no external 3D
models or images: every scene is drawn in code.

You scroll through the wedding. A single camera travels along one continuous
path, the light moves from morning to night, and each ceremony arrives as a
printed card.

| Chapter | Time of day | What the camera sees |
|---------|-------------|----------------------|
| Invitation | Morning | A haveli gateway with a marigold toran. The doors open as you scroll. |
| Haldi | Late morning | The aangan courtyard, brass pots of turmeric, strings of marigold. |
| Mehendi | Afternoon | A neem lawn with low cushions, henna cones and a mandala that draws itself. |
| Sangeet | Dusk | Rang Mahal: a stage, a dholak, hanging lanterns, a lit dance floor. |
| Shaadi | Night | The mandap and the sacred fire. The roof dissolves, the camera looks down on seven dotted rings, and the couple walk the pheras as you scroll. |
| Reception | Night | A terrace under strung lights, then the full schedule, countdown and venue. |

## Run locally

ES modules and import maps need HTTP, so `file://` will not work.

```bash
cd wedding-invite
python3 -m http.server 8080      # then open http://localhost:8080
# or: npx serve .
```

The first load needs a network: three.js comes from unpkg, GSAP and
ScrollTrigger from cdnjs, and the fonts from Google Fonts.

| URL parameter | Effect |
|---------------|--------|
| `?guest=Priya%20Sharma` | Adds a "Dear Priya Sharma," line to the invitation card. Inserted with `textContent`. |
| `?quality=low\|mid\|high` | Forces a performance tier, for testing. |

## Edit your content: only `js/config.js`

Look for `>>> EDIT <<<`.

| Setting | What it does |
|---------|--------------|
| `meta.title`, `meta.description` | Page title and description (also update the static tags in `index.html`, see below). |
| `locale` | Date and time formatting (`en-IN`, `en-GB`, `hi`...). |
| `couple.first`, `second`, `monogram`, `families` | Names on the doors and card, the loader and top bar, and the families named in the invitation line and footer. |
| `wedding.date`, `wedding.utcOffset` | Countdown target and `.ics` times. Keep the two consistent. |
| `venue` | Name, city, address and map link for the venue card. |
| `story.intro` | The blessing line, the Devanagari title, the invitation sentence, the closing line, the scroll hint and the invitation card `palette`. |
| `story.finale` | Titles for the schedule and countdown cards. |
| `events[]` | One entry per ceremony: `id`, `name`, `localName`, `localLang`, `date`, `time`, `endTime`, `venue`, `address`, `mapUrl`, `dressCode`, `blurb`, `palette`. |
| `events[].palette` | `{ paper, ink, accent, rule, frame }`. `paper` is the card colour, `ink` the text, `accent` the headings and button, `rule` the inner hairline, corner flourishes and motif (the "foil"), `frame` the thick outer border (defaults to `rule`). |
| `music.url` | Leave `''` to hide the music button. Use a file you are licensed to use. |
| `hashtag` | Shown in the footer. |
| `palette` | Base colours for the top bar, loader and toast. |
| `ui.*` | Every UI label, so the page can be translated. |

The scene modules (`haldi`, `mehendi`, `sangeet`, `shaadi`, `reception`) and the
camera path are tied to the five ceremony ids above. You can change any text,
date, venue and colour freely. Adding a sixth ceremony needs a new scene module.

Link-preview crawlers do not run JavaScript, so also edit the static `<title>`,
`description`, `og:*` and `twitter:*` tags in `index.html` and set a real
`og:url` and `og:image`.

Add to Calendar is a single understated text link at the end of the venue card.
It downloads one `.ics` file containing every ceremony. Each ceremony card and the
venue card also carry an "Open map" link built from `mapUrl`.

## How it is organised

```
index.html            semantic sections, import map, inline SVG symbols (motifs, corners, divider)
css/styles.css        card system, layouts, reduced-motion and no-WebGL styles
js/config.js          ALL editable content
js/main.js            bootstrap, performance tiers, renderer, loop, scroll to camera
js/cameraPath.js      CatmullRom path, per-station holds, aspect-aware framing
js/ui.js              builds the cards from config, countdown, .ics, guest name, music, loader
js/format.js          locale-aware date and time helpers
js/scenes/            common.js (shared helpers), world.js (sky, ground, light)
                      haldi.js, mehendi.js, sangeet.js, shaadi.js, reception.js
```

* **Scroll is always native.** Each chapter is a tall block with a sticky stage.
  Scroll progress is mapped to a position on the camera path with a hold at each
  ceremony, so the text is readable while the camera dwells and the world moves
  in between.
* **Responsive.** `main.js` chooses a `sheet` layout (portrait: the card is a
  bottom sheet) or a `side` layout (landscape and desktop: the card sits on the
  left) from the real canvas aspect ratio. The camera widens its field of view in
  portrait and backs off until each scene fits the part of the screen the card
  does not cover. Type uses `clamp()`, heights use `svh` with a `vh` fallback, and
  safe-area insets are respected. Tap targets are at least 44px.
* **Performance.** Three tiers set the particle density, antialiasing and a
  device-pixel-ratio cap (1.5 on mobile). The resolution drops automatically if
  the frame rate stays low, and the render loop pauses while the tab is hidden.
* **Fallbacks.** With no WebGL, or if the CDN fails, the cards stack on a flat
  backdrop and the full content stays usable. With `prefers-reduced-motion`
  the card entrance, drift and smoothing are turned off.

## Design notes

**Type.** Three faces, each with a job.

* **Rozha One** is the display face. It is a high-contrast, wedge-serif face that
  covers both Latin and Devanagari, so "haldi" and "हल्दी" are set in the same
  voice rather than a Latin face next to a fallback script. It carries the
  Devanagari ceremony name, the couple's names and the card titles.
* **Cormorant Garamond** (italic and semibold) is the quiet counterpart: the
  English ceremony name in italic, and the date. Its small x-height and long
  strokes read like engraved wedding stationery, and the contrast with Rozha's
  weight keeps the hierarchy clear without more sizes or colours.
* **Mukta** is the body face. It is a humanist sans designed with Devanagari, so
  Hindi and English body text share proportions. It stays legible at 15px on a
  dark card.

Time and venue use `font-variant-caps: all-small-caps`, not uppercase with wide
tracking, so they read as printed small capitals.

**The printed card.** Every ceremony card and the finale cards are built the same
way from CSS and inline SVG:

* A thick outer border over a very low-contrast diagonal hatch, an inner hairline
  with a gap, and paisley and buta corner flourishes in all four corners.
* An ogee arch (a jharokha shape) around the heading, drawn as stretched SVG with
  non-scaling strokes so it keeps a constant line weight at any width.
* One small foil motif above the heading, in a single colour: Ganesh silhouette
  (invitation), marigold (haldi), buta (mehendi), dholak (sangeet), mandap with
  flame (shaadi), diya (reception), kalash (schedule). Dividers use a line with a
  centre bindi.
* Flat metallic gold with deep jewel paper: turmeric for haldi, henna green for
  mehendi, deep magenta for sangeet, sindoor maroon for shaadi, midnight for the
  reception. The invitation and schedule cards are ivory with a vermilion frame.
  Text and accent contrast is at least 4.5:1 on every card.
* No glow, bloom, gradient text or glass. The entrance is a short slide up with a
  slight 3D tilt (`perspective` and `rotateX`), and it is disabled for
  `prefers-reduced-motion`.
* On small screens the ornaments shrink but the corners stay. If a card is taller
  than its sheet it scrolls inside, so nothing is cut off.

## Deploy

It is a static folder: upload it as is. All paths are relative, so project
sub-paths such as GitHub Pages (`/user/repo/`) work.

* **GitHub Pages**: push to a repo, then Settings, Pages, deploy from the
  `main` branch root.
* **Netlify**: drag the folder onto <https://app.netlify.com/drop>.
* **Vercel**: `npx vercel --prod` in the folder, framework preset "Other", no
  build command, output directory `.`.

Personalised links: share `https://your-site/?guest=Name` for each guest.
