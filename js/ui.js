/**
 * DOM layer: fills the page from config, builds the event panels, drives panel
 * reveals (GSAP ScrollTrigger, with a plain fallback), countdown, RSVP via
 * WhatsApp, .ics download, share, guest greeting, music toggle, loader.
 *
 * Security note: every piece of config / URL-provided text is inserted with
 * textContent (or setAttribute for known-safe attributes) — never innerHTML.
 */
import {
  formatDateLong, formatTimeRange, dateParts, parseYMD, parseHM,
} from './format.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

/** Tiny element factory (children are text nodes or elements; never HTML strings). */
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    n.append(kid);
  }
  return n;
}

/** Only allow http(s) links from config into href attributes. */
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '#');

export function initUI(config) {
  const root = document.documentElement;
  const L = config.ui;
  const coupleNames = `${config.couple.first} & ${config.couple.second}`;
  const startedAt = performance.now();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------ theme from config palette
  const cssVars = {
    nightDeep: '--night-deep', night: '--night', plum: '--plum', dusk: '--dusk',
    blush: '--blush', gold: '--gold', goldDeep: '--gold-deep', ivory: '--ivory',
  };
  for (const [k, v] of Object.entries(cssVars)) if (config.palette[k]) root.style.setProperty(v, config.palette[k]);
  const theme = $('meta[name="theme-color"]');
  if (theme && config.palette.night) theme.setAttribute('content', config.palette.night);

  root.lang = (config.locale || 'en').split('-')[0];
  document.title = config.meta.title;
  const desc = $('meta[name="description"]');
  if (desc) desc.setAttribute('content', config.meta.description);

  // ------------------------------------------------------------ static labels
  $$('[data-ui]').forEach((n) => { const v = get(L, n.dataset.ui); if (typeof v === 'string') n.textContent = v; });
  $('#brandMark').textContent = config.couple.monogram;
  $('#loaderMark').textContent = config.couple.monogram;
  $('#nameFirst').textContent = config.couple.first;
  $('#nameSecond').textContent = config.couple.second;
  $('#hashtag').textContent = config.hashtag || '';
  $('#hashtag').hidden = !config.hashtag;

  const musicBtn = $('#musicBtn');
  musicBtn.setAttribute('aria-label', L.musicPlay);

  // ------------------------------------------------------------ story panels
  const bindStory = (section, data) => {
    $$('[data-field]', section).forEach((n) => { if (data[n.dataset.field] != null) n.textContent = data[n.dataset.field]; });
  };
  ['intro', 'meet', 'proposal', 'venue', 'finale'].forEach((id) => bindStory($(`#${id}`), config.story[id] || {}));

  const weddingDate = config.wedding.date;
  $('#introDate').textContent = formatDateLong(weddingDate, config.locale);

  // ------------------------------------------------------------ events: one chapter per event
  $('#eventsHeading').textContent = `${config.story.events.eyebrow} — ${config.story.events.title}`;
  const eventsMount = $('#events');
  config.events.forEach((ev, i) => {
    const id = `ev${i}`;
    const facts = el('dl', { class: 'facts' },
      el('div', {}, el('dt', { text: L.when }), el('dd', {}, formatDateLong(ev.date, config.locale), el('small', { text: formatTimeRange(ev.time, ev.endTime, config.locale) }))),
      el('div', {}, el('dt', { text: L.where }), el('dd', {}, ev.venue, ev.address ? el('small', { text: ev.address }) : null)),
      ev.dressCode ? el('div', {}, el('dt', { text: L.dressCode }), el('dd', { text: ev.dressCode })) : null,
    );
    const panel = el('article', { class: 'panel panel--event' },
      el('p', { class: 'eyebrow', text: `${config.story.events.eyebrow} · ${fill(L.chapter, { i: i + 1, n: config.events.length })}` }),
      el('h3', { class: 'panel__title', id: `${id}-title`, text: ev.name }),
      ev.description ? el('p', { class: 'event-desc', text: ev.description }) : null,
      facts,
      ev.mapUrl ? el('a', { class: 'btn', href: safeUrl(ev.mapUrl), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${L.viewMap}: ${ev.name}` }, L.viewMap) : null,
    );
    eventsMount.append(el('section', { class: 'chapter chapter--event', 'data-chapter': 'event', 'data-index': String(i), 'aria-labelledby': `${id}-title` },
      el('div', { class: 'stage' }, panel)));
  });

  // stagger index for child transitions
  $$('.panel').forEach((p) => Array.from(p.children).forEach((c, i) => c.style.setProperty('--i', String(i))));

  const chapters = $$('.chapter');

  // ------------------------------------------------------------ finale: date, venue, links
  const dp = dateParts(weddingDate, config.locale);
  $('#finDay').textContent = dp.day;
  $('#finMonth').textContent = dp.month;
  $('#finYear').textContent = dp.year;
  $('#finWeekday').textContent = dp.weekday;
  $('#venueName').textContent = config.venue.name;
  $('#venueAddress').textContent = config.venue.address;
  $('#venueMap').setAttribute('href', safeUrl(config.venue.mapUrl));
  $('#countdown').setAttribute('aria-label', L.countdownLabel);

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
        $('#rsvpName').value = name;
      }
    }
  } catch { /* ignore malformed URLs */ }

  // ------------------------------------------------------------ countdown
  const target = new Date(weddingDate).getTime();
  const cd = {
    d: $('#cdDays'), h: $('#cdHours'), m: $('#cdMinutes'), s: $('#cdSeconds'), note: $('#cdNote'),
  };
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
      const desc = [ev.description, ev.dressCode ? `${L.dressCode}: ${ev.dressCode}` : '', ev.mapUrl ? `${L.viewMap}: ${ev.mapUrl}` : ''].filter(Boolean).join('\n');
      lines.push(
        'BEGIN:VEVENT',
        `UID:event-${i}-${icsStamp(start)}@wedding-invitation`,
        `DTSTAMP:${icsStamp(new Date())}`,
        `DTSTART:${icsStamp(start)}`,
        `DTEND:${icsStamp(end)}`,
        `SUMMARY:${icsEscape(`${ev.name} — ${coupleNames}`)}`,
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

  // ------------------------------------------------------------ share
  $('#shareBtn').addEventListener('click', async () => {
    const u = new URL(location.href);
    u.searchParams.delete('guest'); // do not leak the personalised guest name when sharing
    u.hash = '';
    const data = { title: config.meta.title, text: fill(L.shareText, { couple: coupleNames }), url: u.toString() };
    if (navigator.share) {
      try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(data.url);
      showToast(L.linkCopied);
    } catch {
      window.prompt(L.shareFailed, data.url);
    }
  });

  // ------------------------------------------------------------ RSVP → WhatsApp
  const form = $('#rsvpForm');
  const nameInput = $('#rsvpName');
  const nameErr = $('#rsvpNameError');
  const guests = $('#rsvpGuests');
  guests.max = String(config.rsvp.maxGuests || 10);
  $$('input[name="attending"]', form).forEach((r) => r.addEventListener('change', () => {
    const yes = form.elements.attending.value === 'yes';
    guests.disabled = !yes;
    $('#guestsField').style.opacity = yes ? '' : '.5';
  }));
  nameInput.addEventListener('input', () => { nameErr.hidden = true; nameInput.removeAttribute('aria-invalid'); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const R = L.rsvp;
    const name = nameInput.value.trim();
    if (!name) {
      nameErr.textContent = R.nameRequired; nameErr.hidden = false;
      nameInput.setAttribute('aria-invalid', 'true'); nameInput.setAttribute('aria-describedby', 'rsvpNameError');
      nameInput.focus();
      return;
    }
    const phone = String(config.rsvp.whatsappPhone || '').replace(/\D/g, '');
    if (!phone) { showToast(R.notConfigured); return; }
    const yes = form.elements.attending.value === 'yes';
    const count = Math.max(1, Math.min(config.rsvp.maxGuests || 10, parseInt(guests.value, 10) || 1));
    const msg = form.elements.message.value.trim();
    const text = [
      fill(R.header, { couple: coupleNames }),
      `${R.lineName}: ${name}`,
      `${R.lineAttending}: ${yes ? R.yesText : R.noText}`,
      yes ? `${R.lineGuests}: ${count}` : null,
      msg ? `${R.lineMessage}: ${msg}` : null,
    ].filter(Boolean).join('\n');
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
    const a = el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' });
    document.body.append(a);
    a.click();
    a.remove();
  });

  // ------------------------------------------------------------ music (starts only on user tap)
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

  // ------------------------------------------------------------ panel reveal (ScrollTrigger, with fallback)
  function setupReveal() {
    const gs = window.gsap, ST = window.ScrollTrigger;
    if (!gs || !ST) { chapters.forEach((c) => c.classList.add('is-active')); return; }
    gs.registerPlugin(ST);
    ST.config({ ignoreMobileResize: true }); // do not refresh when mobile URL bars show/hide
    chapters.forEach((c) => {
      const isFinale = c.classList.contains('chapter--finale');
      ST.create({
        trigger: c,
        start: isFinale ? 'top 75%' : 'top 40%',
        end: isFinale ? 'max' : 'bottom 60%',
        onToggle: (self) => c.classList.toggle('is-active', self.isActive),
      });
    });
  }
  setupReveal();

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

  return {
    chapters,
    reduced,
    setLayout(layout) { root.dataset.layout = layout; },
    setProgress(p, label) {
      loaderBar.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
      if (label) loaderText.textContent = label;
    },
    /** WebGL missing / failed: plain gradient + fully readable HTML. */
    enableFallback() {
      root.classList.add('no-webgl');
      chapters.forEach((c) => c.classList.add('is-active'));
      const w = window.innerWidth, h = window.innerHeight;
      root.dataset.layout = w / h >= 0.85 ? 'side' : 'sheet';
    },
    finishLoading() {
      if (finished) return;
      finished = true;
      const wait = reduced ? 0 : Math.max(0, 1300 - (performance.now() - startedAt)); // let the monogram breathe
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
