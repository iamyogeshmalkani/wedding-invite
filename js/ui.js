/**
 * DOM layer: the loader, the small chapter indicator, the dock with the map
 * link, countdown and calendar file, the music toggle, and the printed cards
 * as real HTML (visually hidden next to the 3D box so screen readers get the
 * content; shown as a stack when WebGL is unavailable).
 *
 * Every piece of config or URL-provided text goes in with textContent.
 */
import { parseYMD, parseHM } from './format.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid);
  return n;
}
function svgUse(id, cls, viewBox) {
  const s = document.createElementNS(SVG_NS, 'svg');
  s.setAttribute('class', cls);
  s.setAttribute('viewBox', viewBox);
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  const u = document.createElementNS(SVG_NS, 'use');
  u.setAttribute('href', `#${id}`);
  s.append(u);
  return s;
}
const iconPin = () => { const s = svgUse('i-pin', 'icon', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18'); return s; };

export function initUI(config, cards) {
  const root = document.documentElement;
  const L = config.ui;
  const loc = config.locale;
  const [fa, fb] = config.couple.families || ['', ''];
  const coupleNames = `${config.couple.first} & ${config.couple.second}`;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startedAt = performance.now();
  const n = cards.length;

  // ---- page chrome from config
  const cssVars = { ivory: '--ivory', ink: '--ink', vermilion: '--vermilion', gold: '--gold', night: '--night' };
  for (const [k, v] of Object.entries(cssVars)) if (/^#[0-9a-f]{3,8}$/i.test(config.palette[k] || '')) root.style.setProperty(v, config.palette[k]);
  root.lang = (loc || 'en').split('-')[0];
  document.title = config.meta.title;
  $('meta[name="description"]')?.setAttribute('content', config.meta.description);
  $$('[data-ui]').forEach((node) => { const v = get(L, node.dataset.ui); if (typeof v === 'string') node.textContent = v; });
  $('#loaderMark').textContent = config.couple.monogram;
  $('#hint').textContent = L.scrollHint;
  $('#musicBtn').setAttribute('aria-label', L.musicPlay);
  $('#tiltBtn').setAttribute('aria-label', L.tilt);
  $('#cdTitle').textContent = config.story.finale.countdownTitle || '';
  $('#countdown').setAttribute('aria-label', L.countdownLabel);
  $('#finaleTitle').textContent = config.story.finale.title || '';
  const footer = $('#footnote');
  footer.textContent = fill(L.footer, { a: fa, b: fb });
  $('#hashtag').textContent = config.hashtag || '';
  $('#hashtag').hidden = !config.hashtag;

  // ---- the printed cards as HTML
  const style = (p) => `--paper:${p.paper};--ink-c:${p.ink};--accent:${p.accent};--rule:${p.rule};--frame:${p.frame}`;
  const printed = $('#printed');
  const stack = (ids, cls, viewBox) => {
    const s = svgUse(ids[0], cls, viewBox);
    ids.slice(1).forEach((id) => { const u = document.createElementNS(SVG_NS, 'use'); u.setAttribute('href', `#${id}`); s.append(u); });
    return s;
  };
  const who = (p, ...kids) => el('div', { class: 'print__person' },
    el('p', { class: 'print__names', text: p.name }), el('p', { class: 'print__lede', text: `${p.relation} ${p.parents}` }), ...kids);
  cards.forEach((c, i) => {
    let body;
    if (c.kind === 'intro') {
      body = [
        c.greeting ? el('p', { class: 'print__greeting', text: c.greeting }) : null,
        c.invocation ? el('p', { class: 'print__blessing', lang: 'hi', text: c.invocation }) : null,
        stack(['v-ganesh'], 'print__motif', '0 0 100 100'),
        c.shloka.length ? el('p', { class: 'print__shloka', lang: c.titleLang }, c.shloka.map((l) => el('span', { text: l }))) : null,
        el('h2', { class: 'print__local', id: `card-${i}`, lang: c.titleLang, text: c.title }),
        el('p', { class: 'print__lede', text: c.blessingsLabel }),
        el('p', { class: 'print__elders' }, c.grandparents.map((l) => el('span', { text: l }))),
        el('p', { class: 'print__hosts' }, c.hosts.map((l) => el('span', { text: l }))),
        el('p', { class: 'print__lede', text: c.hostsLine }),
        who(c.groom),
        who(c.bride),
        el('p', { class: 'print__date', text: c.muhuratDate }),
        el('p', { class: 'print__time', text: `${c.muhuratLabel} ${c.muhuratTime}` }),
        el('p', { class: 'print__venue', text: c.venue }),
        el('p', { class: 'print__lede', text: c.address }),
        c.welcome ? el('p', { class: 'print__lede', text: `${c.welcomeLabel} ${c.welcome}` }) : null,
        c.compliments ? el('p', { class: 'print__lede', text: `${c.complimentsLabel} ${c.compliments}` }) : null,
      ];
    } else {
      body = [
        el('h2', { class: 'print__title', id: `card-${i}` },
          c.localName ? el('span', { class: 'print__local', lang: c.localLang, text: c.localName }) : null,
          el('span', { class: 'print__name', text: c.name })),
        stack(c.vignette, 'print__vignette', '0 -14 240 262'),
        c.blurb ? el('p', { class: 'print__blurb', text: c.blurb }) : null,
        el('p', { class: 'print__date' }, el('span', { class: 'sr-only', text: `${L.when}: ` }), c.date),
        el('p', { class: 'print__time', text: c.time }),
        el('p', { class: 'print__venue' }, el('span', { class: 'sr-only', text: `${L.where}: ` }), c.venue),
        c.dress ? el('p', { class: 'print__dress' }, el('strong', { text: `${c.dressLabel} ` }), c.dress) : null,
        c.mapUrl ? el('a', { class: 'chip', href: c.mapUrl, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${L.viewMap}: ${c.name}` }, iconPin(), el('span', { text: L.viewMap })) : null,
      ];
    }
    printed.append(el('article', { class: `print print--${c.kind}`, style: style(c.palette), 'aria-labelledby': `card-${i}` }, ...body));
  });

  // ---- dock: map link, countdown, calendar
  const dock = $('#dock');
  const mapLink = $('#mapLink');
  const finalMap = cards[n - 1]?.mapUrl || '';
  const venueMap = (/^https?:\/\//i.test(config.venue.mapUrl || '') ? config.venue.mapUrl : '') || finalMap;
  const toast = $('#toast');
  let toastTimer = 0;
  const showToast = (msg) => {
    toast.textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
  };

  const target = new Date(config.wedding.date).getTime();
  const cd = { d: $('#cdDays'), h: $('#cdHours'), m: $('#cdMinutes'), s: $('#cdSeconds'), note: $('#cdNote') };
  const pad = (v) => String(v).padStart(2, '0');
  const setText = (node, v) => { if (node.textContent !== v) node.textContent = v; };
  function tick() {
    if (Number.isNaN(target)) { ['d', 'h', 'm', 's'].forEach((k) => setText(cd[k], '--')); return; }
    const diff = target - Date.now();
    if (diff > 0) {
      const sec = Math.floor(diff / 1000);
      setText(cd.d, String(Math.floor(sec / 86400)));
      setText(cd.h, pad(Math.floor((sec % 86400) / 3600)));
      setText(cd.m, pad(Math.floor((sec % 3600) / 60)));
      setText(cd.s, pad(sec % 60));
      setText(cd.note, diff < 86400000 ? L.countdownSoon : '');
    } else {
      ['d', 'h', 'm', 's'].forEach((k) => setText(cd[k], '00'));
      setText(cd.note, -diff < 12 * 3600 * 1000 ? L.countdownNow : L.countdownPast);
    }
  }
  tick();
  setInterval(tick, 1000);

  // ---- calendar file (.ics) with every ceremony
  const icsEscape = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const icsFold = (line) => {
    const out = []; let cur = ''; let bytes = 0;
    for (const ch of line) {
      const b = new TextEncoder().encode(ch).length;
      if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
      cur += ch; bytes += b;
    }
    out.push(cur);
    return out.join('\r\n ');
  };
  const icsStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function buildICS() {
    const offset = config.wedding.utcOffset || 'Z';
    const p2 = (v) => String(v).padStart(2, '0');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding Invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEscape(coupleNames)}`];
    config.events.forEach((ev, i) => {
      const ymd = parseYMD(ev.date); const hm = parseHM(ev.time);
      if (!ymd || !hm) return;
      const start = new Date(`${ev.date.slice(0, 10)}T${p2(hm.h)}:${p2(hm.min)}:00${offset}`);
      if (Number.isNaN(start.getTime())) return;
      let end;
      const ehm = parseHM(ev.endTime);
      if (ehm) {
        end = new Date(`${ev.date.slice(0, 10)}T${p2(ehm.h)}:${p2(ehm.min)}:00${offset}`);
        if (end <= start) end = new Date(end.getTime() + 86400000);
      }
      if (!end || Number.isNaN(end.getTime())) end = new Date(start.getTime() + 3 * 3600000);
      const desc = [ev.blurb, ev.dressCode ? `${L.dressCode}: ${ev.dressCode}` : '', ev.mapUrl ? `${L.viewMap}: ${ev.mapUrl}` : ''].filter(Boolean).join('\n');
      lines.push('BEGIN:VEVENT', `UID:event-${i}-${icsStamp(start)}@wedding-invitation`, `DTSTAMP:${icsStamp(new Date())}`,
        `DTSTART:${icsStamp(start)}`, `DTEND:${icsStamp(end)}`, `SUMMARY:${icsEscape(`${ev.name}, ${coupleNames}`)}`,
        `LOCATION:${icsEscape([ev.venue, ev.address].filter(Boolean).join(', '))}`, `DESCRIPTION:${icsEscape(desc)}`,
        ev.mapUrl ? `URL:${ev.mapUrl}` : null,
        'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(ev.name)}`, 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return `${lines.filter(Boolean).map(icsFold).join('\r\n')}\r\n`;
  }
  $('#calBtn').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([buildICS()], { type: 'text/calendar;charset=utf-8' }));
    const a = el('a', { href: url, download: 'wedding-invitation.ics' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(L.calendarSaved);
  });

  // ---- music: starts only on a tap
  const musicBtn = $('#musicBtn');
  if (config.music?.url) {
    const audio = new Audio();
    audio.src = config.music.url; audio.loop = true; audio.preload = 'none';
    audio.volume = Math.min(1, Math.max(0, config.music.volume ?? 0.5));
    const sync = () => {
      const on = !audio.paused;
      musicBtn.setAttribute('aria-pressed', String(on));
      musicBtn.setAttribute('aria-label', on ? L.musicPause : L.musicPlay);
    };
    audio.addEventListener('play', sync);
    audio.addEventListener('pause', sync);
    musicBtn.addEventListener('click', async () => {
      if (audio.paused) { try { await audio.play(); } catch { showToast(L.musicError); } } else audio.pause();
    });
    musicBtn.hidden = false;
  }

  // ---- loader
  const loaderBar = $('#loaderBar');
  let finished = false;
  let hudIndex = -2, hudMode = '';
  const probe = el('div', { style: 'position:fixed;left:0;bottom:0;height:env(safe-area-inset-bottom,0px);width:0;visibility:hidden' });
  document.body.append(probe);
  const DOCK_H = { none: 0, map: 76, final: 164 };

  return {
    reduced,
    /** Pixels the camera should leave free at the bottom of the screen. */
    reserve(mode) { return (mode === 'none' ? 64 : DOCK_H[mode]) + probe.offsetHeight; },
    setProgress(p) { loaderBar.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`; },
    setTheme(preset) { root.style.setProperty('--hud', preset.hud); root.style.setProperty('--surface', preset.surface); },
    onTilt(handler) {
      const btn = $('#tiltBtn');
      btn.hidden = false;
      btn.addEventListener('click', async () => {
        const on = await handler();
        btn.setAttribute('aria-pressed', String(on));
        if (!on) btn.hidden = true;
      });
    },
    /** Called every frame with the timeline state; only touches the DOM when something changed. */
    update(st) {
      const active = st.active;
      const idx = active >= 0 ? active : (st.E > 0 ? n - 1 : -1);
      if (idx !== hudIndex) {
        hudIndex = idx;
        const c = cards[idx];
        $('#hudCount').textContent = idx >= 0 ? fill(L.chapterOf, { i: idx + 1, n }) : '';
        $('#hudName').textContent = idx >= 0 ? c.label : '';
        root.classList.toggle('has-chapter', idx >= 0);
        const href = idx === n - 1 ? venueMap || c.mapUrl : (c?.mapUrl || '');
        if (href) { mapLink.setAttribute('href', href); mapLink.hidden = false; } else mapLink.hidden = true;
      }
      const mode = active === n - 1 || st.E > 0 ? 'final' : (active >= 1 ? 'map' : 'none');
      if (mode !== hudMode) { hudMode = mode; dock.dataset.mode = mode; }
      root.classList.toggle('is-closed', st.T < 0.06);
      return mode;
    },
    enableFallback() {
      root.classList.add('no-webgl');
      printed.append(dock);
      dock.dataset.mode = 'final';
      mapLink.setAttribute('href', venueMap); mapLink.hidden = !venueMap;
    },
    finishLoading() {
      if (finished) return;
      finished = true;
      const wait = reduced ? 0 : Math.max(0, 1000 - (performance.now() - startedAt));
      setTimeout(() => {
        loaderBar.style.transform = 'scaleX(1)';
        root.classList.remove('is-loading');
        root.classList.add('is-ready');
      }, wait);
    },
  };
}
