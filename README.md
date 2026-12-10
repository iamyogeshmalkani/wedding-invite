# Wedding e-invitation — scroll-driven 3D story

A mobile-first wedding invitation built with plain HTML/CSS/ES modules and
[three.js](https://threejs.org/) (no build step, no external 3D models or
images). The camera travels along one continuous night-time world while you
scroll: dusk sky and names → two lanterns that meet → the proposal under a big
moon → the mandap → one floating card per event → a finale with countdown, RSVP
and calendar.

## Run locally

ES modules and import maps need to be served over HTTP (opening `index.html`
via `file://` will not work).

```bash
cd wedding-invite
npx serve .                      # then open the printed URL
# or
python3 -m http.server 8080      # then open http://localhost:8080
```

An internet connection is needed the first time: three.js and its addons load
from unpkg, GSAP/ScrollTrigger from cdnjs and the fonts from Google Fonts.
(To self-host, download those files and change the import map in `index.html`
and the `<script>`/`<link>` URLs.)

Handy URL parameters:

| Parameter | Effect |
|-----------|--------|
| `?guest=Priya%20Sharma` | Personalised greeting + pre-filled RSVP name (set via `textContent`, sanitised) |
| `?quality=low\|mid\|high` | Force a performance tier (useful for testing) |

## Edit your content — only `js/config.js`

Everything lives in `js/config.js` (look for `>>> EDIT <<<`):

| Setting | What it does |
|---------|--------------|
| `couple.first / second / monogram` | Names in 3D, loader and top bar |
| `wedding.date`, `wedding.utcOffset` | Countdown target, big date, `.ics` times (keep the offsets consistent) |
| `venue` | Name, address and map link in the finale card |
| `story.*` | Eyebrow / title / text of every chapter |
| `events[]` | `name, date, time, endTime, venue, address, mapUrl, dressCode, description`. Add or remove entries — the 3D cards and camera path adapt (1–8 work best) |
| `rsvp.whatsappPhone` | Digits only, with country code, no `+` (e.g. `919876543210`). RSVP opens `wa.me` with the reply pre-written |
| `music.url` | Leave `''` to hide the music button. Use a file you are licensed to use, e.g. `assets/song.mp3` |
| `hashtag` | Shown in the footer |
| `palette` | Hex colours driving both the CSS theme and the 3D world |
| `ui.*` | Every UI label, so you can translate the page |
| `locale` | Used for date/time formatting (`en`, `en-GB`, `hi`, `fr`…) |

Also update the static tags in `index.html` — `<title>`, `description`,
`og:*`, `twitter:*` (and add an `og:image`) — because link-preview crawlers do
not run JavaScript. Replace `og:url` with your real address.

## How it is organised

```
index.html            semantic sections, import map, meta tags, inline SVG favicon
css/styles.css        responsive layout, panels, loader, reduced-motion styles
js/config.js          ALL editable content
js/main.js            bootstrap, performance tiers, renderer, loop, resize, scroll → camera
js/cameraPath.js      CatmullRomCurve3 path + look-at targets, aspect-aware framing
js/ui.js              DOM panels, countdown, RSVP, .ics, share, guest name, music, loader
js/format.js          locale-aware date/time helpers (DOM + 3D cards)
js/scenes/            atmosphere (sky, stars, terrain, petals) + one module per chapter
                      intro · meet · proposal · venue · events · finale   (common.js = shared helpers)
```

* **Scroll** is always native. The page is a tall column of chapters; each
  chapter's text panel is `position: sticky`. Scroll position is smoothed and
  mapped to a fractional "station" index; the camera dwells at each station
  while its text is readable and travels in between.
* **Responsive**: `main.js` picks a `sheet` (portrait: bottom-sheet panels) or
  `side` (landscape/desktop: left panel) layout from the real canvas aspect
  ratio and sets `data-layout` on `<html>`. The camera widens its FOV in
  portrait, backs off until each chapter's subject fits the *uncovered* part of
  the screen, and shifts the projection so the subject sits beside / above the
  panel.
* **Performance tiers** (`high` / `mid` / `low`) come from `devicePixelRatio`,
  screen size, `hardwareConcurrency`, `deviceMemory`: pixel-ratio cap
  (1.5 mobile / 2 desktop), particle and terrain density, antialiasing, and
  bloom (high tier, desktop only). Resolution is also lowered automatically
  if the frame rate stays under ~40 fps. Rendering pauses while the tab is
  hidden. Chapters outside the camera's reach are culled.
* **Accessibility / fallbacks**: if WebGL or the CDN is unavailable the
  gradient background and the full HTML content remain usable.
  `prefers-reduced-motion` disables petals, drift, fireworks and smoothing and
  makes reveals instant.

## Deploy

It is a static folder — upload it as is.

* **Netlify**: drag the `wedding-invite` folder onto <https://app.netlify.com/drop>, or
  `npx netlify-cli deploy --dir . --prod`.
* **Vercel**: `npx vercel --prod` inside the folder (framework preset "Other", no build command,
  output directory `.`).
* **GitHub Pages**: push the folder to a repo → *Settings → Pages → Deploy from branch*
  (root). All paths are relative, so project sub-paths (`/user/repo/`) work.

Personalised links: share `https://your-site/?guest=Name` per guest.
