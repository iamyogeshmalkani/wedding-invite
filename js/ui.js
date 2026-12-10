/**
 * DOM layer: fills the page from config, builds the ceremony cards and the
 * schedule, drives which card is showing (GSAP ScrollTrigger, with an
 * IntersectionObserver fallback), countdown, .ics download, guest greeting,
 * music toggle, loader.
 *
 * Security note: every piece of config / URL-provided text is inserted with
 * textContent (or setAttribute for known-safe attributes), never innerHTML.
 */
import {
  formatDateLong, formatDateShort, formatTimeRange, parseYMD, parseHM,
} from './format.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
const SVG_NS = 'http://www.w3.org/2000/svg';

/** The journey runs in this order; a ceremony missing from config is skipped. */
const CEREMONIES = ['haldi', 'mehendi', 'sangeet', 'shaadi'];
/** Chapters that need a longer scroll: [section length in screens, camera hold in screens]. */
const LENGTHS = { intro: [2.4, 0.35], haldi: [1.5, 0], mehendi: [2.2, 0.45], sangeet: [1.5, 0], shaadi: [4.0, 1.1] };

const HEX = /^#[0-9a-f]{3,8}$/i;
const safeHex = (v, fallback) => (HEX.test(String(v || '')) ? v : fallback);
/** Only allow http(s) links from config into href attributes. */
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '#');

/** Tiny element factory (children are text nodes or elements; never HTML strings). */
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'style') n.setAttribute('style', v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    n.append(kid);
  }
  return n;
}
function svgUse(id, cls, w, h) {
  const s = document.createElementNS(SVG_NS, 'svg');
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  if (w) { s.setAttribute('width', w); s.setAttribute('height', h || w); }
  const u = document.createElementNS(SVG_NS, 'use');
  u.setAttribute('href', `#${id}`);
  s.append(u);
  return s;
}
const iconSvg = (id) => { const s = svgUse(id, 'icon', 18, 18); s.setAttribute('viewBox', '0 0 24 24'); return s; };
const motifSvg = (id) => { const s = svgUse(id, 'motif'); s.setAttribute('viewBox', '0 0 48 48'); return s; };
const dividerSvg = () => { const s = svgUse('divider', 'divider'); s.setAttribute('viewBox', '0 0 160 12'); return s; };

/** A pointed (ogee) arch drawn as two nested outlines; it stretches to whatever it frames. */
const ARCH_PATH = 'M1 100V40C1 24 28 16 50 1C72 16 99 24 99 40V100Z';
function archLines() {
  return [0, 1].map((i) => {
    const s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('class', `arch__line arch__line--${i}`);
    s.setAttribute('viewBox', '0 0 100 100');
    s.setAttribute('preserveAspectRatio', 'none');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', ARCH_PATH);
    s.append(p);
    return s;
  });
}
/** One foil motif per chapter, drawn in the card's rule colour. */
const MOTIFS = { intro: 'm-ganesh', haldi: 'm-marigold', mehendi: 'm-buta', sangeet: 'm-dholak', shaadi: 'm-mandap', reception: 'm-diya' };

export function initUI(config) {
  const root = document.documentElement;
  const L = config.ui;
  const [fa, fb] = config.couple.families || ['', ''];
  const coupleNames = `${config.couple.first} & ${config.couple.second}`;
  const startedAt = performance.now();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loc = config.locale;

  // ------------------------------------------------------------ theme from config palette
  const cssVars = { ivory: '--ivory', ink: '--ink', vermilion: '--vermilion', gold: '--gold', night: '--night' };
  for (const [k, v] of Object.entries(cssVars)) if (HEX.test(config.palette[k] || '')) root.style.setProperty(v, config.palette[k]);

  root.lang = (loc || 'en').split('-')[0];
  document.title = config.meta.title;
  const desc = $('meta[name="description"]');
  if (desc) desc.setAttribute('content', config.meta.description);

  // ------------------------------------------------------------ static labels
  $$('[data-ui]').forEach((n) => { const v = get(L, n.dataset.ui); if (typeof v === 'string') n.textContent = v; });
  $('#brandLink').setAttribute('aria-label', L.backToTop);
  $('#brandMark').textContent = config.couple.monogram;
  $('#loaderMark').textContent = config.couple.monogram;
  $('#nameFirst').textContent = config.couple.first;
  $('#nameSecond').textContent = config.couple.second;
  $('#hashtag').textContent = config.hashtag || '';
  $('#hashtag').hidden = !config.hashtag;
  $('#footnote').textContent = fill(L.footer, { a: fa, b: fb });
  $('#musicBtn').setAttribute('aria-label', L.musicPlay);

  // ------------------------------------------------------------ the doors (intro)
  const paletteStyle = (src) => {
    const p = src.palette || {};
    const rule = safeHex(p.rule, '#9a7418');
    return `--paper:${safeHex(p.paper, '#f6ecd6')};--ink-c:${safeHex(p.ink, '#2a1810')};--accent:${safeHex(p.accent, '#b3261e')};--rule:${rule};--frame:${safeHex(p.frame, rule)}`;
  };
  const S = config.story;
  const bl = $('#blessing');
  bl.textContent = S.intro.blessing || '';
  bl.hidden = !S.intro.blessing;
  const sub = $('#introSub');
  sub.textContent = S.intro.title || '';
  sub.hidden = !S.intro.title;
  if (S.intro.titleLang) sub.lang = S.intro.titleLang;
  $('#inviteLine').textContent = fill(S.intro.invitation, { families: fill(L.families, { a: fa, b: fb }) });
  $('#closingLine').textContent = S.intro.closing || '';
  $('#scrollHint').textContent = S.intro.hint || '';
  $('.intro-card').setAttribute('style', paletteStyle(S.intro));
  $('#introArch').prepend(...archLines(), motifSvg(MOTIFS.intro));

  const dates = config.events.map((e) => parseYMD(e.date)).filter(Boolean).map((d) => Date.UTC(d.y, d.m - 1, d.d)).sort((a, b) => a - b);
  let range = '';
  if (dates.length) {
    try {
      range = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).formatRange(dates[0], dates[dates.length - 1]);
    } catch { range = formatDateLong(config.wedding.date, loc); }
  }
  $('#introDate').textContent = [range, config.venue.city].filter(Boolean).join(', ');

  // ------------------------------------------------------------ ceremony cards
  const eventById = new Map(config.events.map((e) => [e.id, e]));
  let pheraDots = [];
  let pheraText = null;

  const sr = (text) => el('span', { class: 'sr-only', text: `${text}: ` });

  function ceremonyCard(ev, idBase) {
    const title = el('h2', { class: 'ceremony__name', id: `${idBase}-title` },
      ev.localName ? el('span', { class: 'ceremony__local', lang: ev.localLang || 'hi', text: ev.localName }) : null,
      el('span', { class: 'ceremony__latin', text: ev.name }),
    );
    const arch = el('header', { class: 'arch' }, ...archLines(), MOTIFS[ev.id] ? motifSvg(MOTIFS[ev.id]) : null, title);
    let pheras = null;
    if (ev.id === 'shaadi') {
      pheraDots = Array.from({ length: 7 }, () => el('i'));
      pheraText = el('span', { class: 'pheras__text' });
      pheras = el('div', { class: 'pheras', role: 'img', 'aria-label': `${L.pheras}: 7` }, el('span', { class: 'pheras__dots', 'aria-hidden': 'true' }, pheraDots), pheraText);
    }
    return el('article', { class: 'panel card-paper ceremony', style: paletteStyle(ev) },
      el('div', { class: 'card-body' },
        arch,
        ev.blurb ? el('p', { class: 'blurb', text: ev.blurb }) : null,
        pheras,
        dividerSvg(),
        el('div', { class: 'when' },
          el('p', { class: 'date' }, sr(L.when), formatDateLong(ev.date, loc)),
          el('p', { class: 'smallcaps', text: formatTimeRange(ev.time, ev.endTime, loc) }),
        ),
        el('p', { class: 'smallcaps' }, sr(L.where), ev.venue),
        ev.dressCode ? el('p', { class: 'dress' }, el('span', { class: 'smallcaps', text: L.dressCode }), ' ', ev.dressCode) : null,
        ev.mapUrl ? el('a', { class: 'btn btn--ghost', href: safeUrl(ev.mapUrl), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${L.viewMap}: ${ev.name}` }, iconSvg('i-pin'), el('span', { text: L.viewMap })) : null,
      ),
    );
  }

  const eventsMount = $('#events');
  const ceremonyIds = CEREMONIES.filter((id) => eventById.has(id));
  config.events.forEach((e) => { if (!CEREMONIES.includes(e.id) && e.id !== 'reception') console.warn('[invitation] unknown event id', e.id); });
  ceremonyIds.forEach((id) => {
    const ev = eventById.get(id);
    const [len, hold] = LENGTHS[id] || [1.5, 0];
    eventsMount.append(el('section', {
      class: 'chapter chapter--event', id, 'data-chapter': id, 'data-hold': String(hold), style: `--len:${len}`, 'aria-labelledby': `${id}-title`,
    }, el('div', { class: 'stage' }, ceremonyCard(ev, id))));
  });
  const intro = $('#intro');
  intro.dataset.hold = String(LENGTHS.intro[1]);
  intro.style.setProperty('--len', String(LENGTHS.intro[0]));

  // ------------------------------------------------------------ finale: reception card, schedule, venue
  const rec = eventById.get('reception');
  const recMount = $('#receptionCard');
  if (rec) {
    const card = ceremonyCard(rec, 'rcpt');
    card.classList.remove('panel');
    recMount.replaceWith(card);
  } else recMount.remove();
  $('#finaleTitle').textContent = S.finale.title || '';

  const schedule = [...config.events].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  $('#scheduleTitle').textContent = S.finale.scheduleTitle || '';
  const list = $('#scheduleList');
  schedule.forEach((ev) => {
    list.append(el('li', { class: 'sch' },
      el('div', { class: 'sch__when' }, el('span', { class: 'sch__date', text: formatDateShort(ev.date, loc) }), el('span', { class: 'sch__time', text: formatTimeRange(ev.time, ev.endTime, loc) })),
      el('div', { class: 'sch__what' },
        el('p', { class: 'sch__name' }, el('span', { text: ev.name }), ev.localName ? el('span', { class: 'sch__local', lang: ev.localLang || 'hi', text: ev.localName }) : null),
        el('p', { class: 'sch__venue smallcaps', text: ev.venue }),
      ),
    ));
  });
  $('#cdTitle').textContent = S.finale.countdownTitle || '';
  $('#venueName').textContent = config.venue.name;
  $('#venueAddress').textContent = config.venue.address;
  $('#venueMap').setAttribute('href', safeUrl(config.venue.mapUrl));
  $('#countdown').setAttribute('aria-label', L.countdownLabel);

  // chapters in scroll order: the intro, each ceremony, then the finale
  const chapters = [intro, ...$$('.chapter--event', eventsMount), $('#reception')];
  const chapterIds = ['intro', ...ceremonyIds, 'reception'];

  // ornate corner flourishes on every printed card
  $$('.card-paper').forEach((card) => {
    ['tl', 'tr', 'bl', 'br'].forEach((pos) => { const c = svgUse('corner', `corner corner--${pos}`); c.setAttribute('viewBox', '0 0 48 48'); card.append(c); });
  });

  // ------------------------------------------------------------ toast
  const toast = $('#toast');
  let toastTimer = 0;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2600);
  }

  // ------------------------------------------------------------ guest greeting (?guest=Name)
  try {
    const raw = new URLSearchParams(location.search).get('guest');
    if (raw) {
      // strip control chars, collapse whitespace, cap length; rendered via textContent only
      const name = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (name) {
        const g = $('#guestGreeting');
        g.textContent = fill(L.guestGreeting, { name });
        g.hidden = false;
      }
    }
  } catch { /* ignore malformed URLs */ }

  // ------------------------------------------------------------ countdown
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

  // ------------------------------------------------------------ calendar (.ics)
  const icsEscape = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const icsFold = (line) => {
    // RFC 5545: lines max 75 octets, continuation lines begin with a space
    const out = [];
    let cur = '';
    let bytes = 0;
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
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding Invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      `X-WR-CALNAME:${icsEscape(coupleNames)}`];
    config.events.forEach((ev, i) => {
      const ymd = parseYMD(ev.date); const hm = parseHM(ev.time);
      if (!ymd || !hm) return;
      const p2 = (v) => String(v).padStart(2, '0');
      const start = new Date(`${ev.date.slice(0, 10)}T${p2(hm.h)}:${p2(hm.min)}:00${offset}`);
      if (Number.isNaN(start.getTime())) return;
      let end;
      const ehm = parseHM(ev.endTime);
      if (ehm) {
        end = new Date(`${ev.date.slice(0, 10)}T${p2(ehm.h)}:${p2(ehm.min)}:00${offset}`);
        if (end <= start) end = new Date(end.getTime() + 86400000); // finishes after midnight
      }
      if (!end || Number.isNaN(end.getTime())) end = new Date(start.getTime() + 3 * 3600000);
      const desc = [ev.blurb, ev.dressCode ? `${L.dressCode}: ${ev.dressCode}` : '', ev.mapUrl ? `${L.viewMap}: ${ev.mapUrl}` : ''].filter(Boolean).join('\n');
      lines.push(
        'BEGIN:VEVENT',
        `UID:event-${i}-${icsStamp(start)}@wedding-invitation`,
        `DTSTAMP:${icsStamp(new Date())}`,
        `DTSTART:${icsStamp(start)}`,
        `DTEND:${icsStamp(end)}`,
        `SUMMARY:${icsEscape(`${ev.name}, ${coupleNames}`)}`,
        `LOCATION:${icsEscape([ev.venue, ev.address].filter(Boolean).join(', '))}`,
        `DESCRIPTION:${icsEscape(desc)}`,
        ev.mapUrl ? `URL:${ev.mapUrl}` : null,
        'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(ev.name)}`, 'END:VALARM',
        'END:VEVENT',
      );
    });
    lines.push('END:VCALENDAR');
    return `${lines.filter(Boolean).map(icsFold).join('\r\n')}\r\n`;
  }
  $('#calBtn').addEventListener('click', () => {
    const blob = new Blob([buildICS()], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: 'wedding-invitation.ics' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(L.calendarSaved);
  });

  // ------------------------------------------------------------ music (starts only on user tap)
  const musicBtn = $('#musicBtn');
  if (config.music && config.music.url) {
    const audio = new Audio();
    audio.src = config.music.url;
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = Math.min(1, Math.max(0, config.music.volume ?? 0.5));
    const sync = () => {
      const on = !audio.paused;
      musicBtn.setAttribute('aria-pressed', String(on));
      musicBtn.setAttribute('aria-label', on ? L.musicPause : L.musicPlay);
    };
    audio.addEventListener('play', sync);
    audio.addEventListener('pause', sync);
    musicBtn.addEventListener('click', async () => {
      if (audio.paused) {
        try { await audio.play(); } catch { showToast(L.musicError); }
      } else audio.pause();
    });
    musicBtn.hidden = false;
  }

  // ------------------------------------------------------------ which card is showing
  const storyChapters = chapters.filter((c) => !c.classList.contains('chapter--finale'));
  chapters.forEach((c) => { if (c.classList.contains('chapter--finale')) c.classList.add('is-active'); });
  function setupReveal() {
    const gs = window.gsap, ST = window.ScrollTrigger;
    if (gs && ST) {
      gs.registerPlugin(ST);
      ST.config({ ignoreMobileResize: true }); // do not refresh when mobile URL bars show/hide
      storyChapters.forEach((c) => {
        const isIntro = c === intro;
        ST.create({
          trigger: c,
          start: isIntro ? 'top top' : 'top 40%',
          end: isIntro ? () => `+=${Math.round(window.innerHeight * 0.9)}` : 'bottom 60%',
          onToggle: (self) => c.classList.toggle('is-active', self.isActive),
        });
      });
    } else if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle('is-active', en.isIntersecting)),
        { rootMargin: '-45% 0px -45% 0px' });
      storyChapters.forEach((c) => io.observe(c));
    } else storyChapters.forEach((c) => c.classList.add('is-active'));
  }
  // the first card is visible before any script finishes loading
  intro.classList.add('is-active');
  window.addEventListener('load', setupReveal);
  if (document.readyState === 'complete') setupReveal();

  // ------------------------------------------------------------ thin scroll progress bar
  const bar = $('#progressBar');
  let barQueued = false;
  const updateBar = () => {
    barQueued = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0})`;
  };
  addEventListener('scroll', () => { if (!barQueued) { barQueued = true; requestAnimationFrame(updateBar); } }, { passive: true });

  // ------------------------------------------------------------ public API
  const loaderBar = $('#loaderBar');
  const loaderText = $('#loaderText');
  let finished = false;
  let lastPhera = -1;

  return {
    chapters,
    chapterIds,
    reduced,
    setLayout(layout) { root.dataset.layout = layout; },
    setProgress(p, label) {
      loaderBar.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
      if (label) loaderText.textContent = label;
    },
    /** Rounds of the fire completed so far (0 to 7), shown in the shaadi card. */
    setPhera(count) {
      if (!pheraText || count === lastPhera) return;
      lastPhera = count;
      pheraDots.forEach((d, i) => d.classList.toggle('is-done', i < count));
      pheraText.textContent = `${L.pheras}: ${fill(L.pheraProgress, { i: count, n: 7 })}`;
    },
    /** WebGL missing / failed: flat backdrop + fully readable HTML. */
    enableFallback() {
      root.classList.add('no-webgl');
      chapters.forEach((c) => c.classList.add('is-active'));
      const w = window.innerWidth, h = window.innerHeight;
      root.dataset.layout = w / h >= 0.85 ? 'side' : 'sheet';
    },
    finishLoading() {
      if (finished) return;
      finished = true;
      const wait = reduced ? 0 : Math.max(0, 1100 - (performance.now() - startedAt)); // let the monogram show
      setTimeout(() => {
        loaderBar.style.transform = 'scaleX(1)';
        root.classList.remove('is-loading');
        root.classList.add('is-ready');
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
        updateBar();
      }, wait);
    },
  };
}
