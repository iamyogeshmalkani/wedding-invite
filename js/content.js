/**
 * Turns config.js into plain card data. The 3D scene paints it onto the cards
 * (gl/art.js) and the DOM layer prints it as HTML (ui.js, for screen readers
 * and for the no-WebGL fallback), so the two always say the same thing.
 */
import { formatDateLong, formatTime, formatTimeRange } from './format.js';
import { VIGNETTES } from './ornaments.js';

const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

/** Only allow http(s) links from config into href attributes. */
export const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');

const HEX = /^#[0-9a-f]{3,8}$/i;
const hex = (v, fallback) => (HEX.test(String(v || '')) ? v : fallback);

/** Illustration (a frame and a scene, see ornaments.js) for each ceremony; `events[].vignette` overrides. */
const pickVignette = (ev) => VIGNETTES[ev.vignette] || VIGNETTES[ev.id] || VIGNETTES.shaadi;

function palette(p = {}, fallback) {
  const rule = hex(p.rule, fallback.rule);
  return {
    paper: hex(p.paper, fallback.paper),
    ink: hex(p.ink, fallback.ink),
    accent: hex(p.accent, fallback.accent),
    rule,
    frame: hex(p.frame, rule),
  };
}

/** `?guest=Name`: control characters stripped, whitespace collapsed, length capped. */
export function guestName() {
  try {
    const raw = new URLSearchParams(location.search).get('guest');
    if (!raw) return '';
    return raw.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  } catch { return ''; }
}

export function buildCards(config) {
  const L = config.ui;
  const S = config.story.intro;
  const loc = config.locale;
  const { groom, bride, monogram } = config.couple;
  const list = (v) => [].concat(v || []).map(String).filter(Boolean);
  const person = (name, side) => ({ name, relation: side.relation || '', parents: side.parents || '' });

  const guest = guestName();
  const welcome = list(S.welcome?.names);
  const compliments = list(S.compliments?.names);
  const cards = [{
    id: 'intro',
    kind: 'intro',
    label: S.label || '',
    palette: palette(S.palette, { paper: '#ecdcb8', ink: '#1c0f08', accent: '#9a1d17', rule: '#98701a' }),
    greeting: guest ? fill(L.guestGreeting, { name: guest }) : '',
    invocation: S.invocation || '',
    shloka: list(S.shloka),
    title: S.title || '',
    titleLang: S.titleLang || 'hi',
    blessingsLabel: S.blessingsLabel || '',
    grandparents: list([groom.grandparents, bride.grandparents]),
    hosts: list([groom.parents, bride.parents]),
    hostsLine: S.hostsLine || '',
    groom: person(config.couple.first, groom),
    bride: person(config.couple.second, bride),
    muhuratLabel: L.muhurat,
    muhuratDate: formatDateLong(config.wedding.date, loc),
    muhuratTime: formatTime(config.wedding.date, loc),
    venue: config.venue.name || '',
    address: config.venue.address || '',
    welcomeLabel: S.welcome?.label || '',
    welcome: welcome.join(', '),
    complimentsLabel: S.compliments?.label || '',
    compliments: compliments.join(', '),
    monogram,
  }];

  for (const ev of config.events) {
    cards.push({
      id: ev.id,
      kind: 'event',
      label: ev.name,
      palette: palette(ev.palette, { paper: '#2e3b1a', ink: '#f3eed8', accent: '#e9cf7a', rule: '#d6b95e' }),
      vignette: pickVignette(ev),
      name: ev.name,
      localName: ev.localName || '',
      localLang: ev.localLang || 'hi',
      date: formatDateLong(ev.date, loc),
      time: formatTimeRange(ev.time, ev.endTime, loc),
      venue: ev.venue || '',
      address: ev.address || '',
      dressLabel: L.dressCode,
      dress: ev.dressCode || '',
      blurb: ev.blurb || '',
      mapUrl: safeUrl(ev.mapUrl),
    });
  }
  return cards;
}

/** Every string the canvases will draw, so the right font subsets (Devanagari) are loaded first. */
export function sampleText(cards) {
  const out = [];
  const walk = (v) => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(cards);
  return out.join(' ');
}
