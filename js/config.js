/**
 * ============================================================================
 *  WEDDING INVITATION: ALL EDITABLE CONTENT LIVES IN THIS FILE
 * ============================================================================
 *  Everything marked  >>> EDIT <<<  is placeholder content. Replace it with
 *  your own. No other file needs to change for a normal invitation.
 *
 *  Dates use ISO format (YYYY-MM-DD). Times use 24h "HH:MM". All text is
 *  inserted with textContent, so symbols such as & < > are safe in any string.
 *
 *  Each entry in `events` becomes one printed card in the invitation box, in
 *  the order listed. The last one is the closing card, with the countdown, the
 *  map link and the calendar file. Add, remove or reorder events freely.
 * ============================================================================
 */
export const config = {
  // ---------------------------------------------------------------- Page meta
  // (Also edit <title>/<meta> in index.html: social crawlers do not run JS.)
  meta: {
    title: 'Aarav & Meera, 11 to 14 February 2027, Jaipur',                       // >>> EDIT <<<
    description: 'The Sharma and Kapoor families invite you to the wedding of Aarav and Meera, 11 to 14 February 2027, Jaipur.', // >>> EDIT <<<
  },

  // Locale for dates and times ('en-IN', 'en-GB', 'hi-IN', ...).
  locale: 'en-IN',

  // --------------------------------------------------------------- The couple
  couple: {
    first: 'Aarav',        // >>> EDIT <<<
    second: 'Meera',       // >>> EDIT <<<
    monogram: 'A & M',     // loading screen and top bar
    families: ['Sharma', 'Kapoor'], // >>> EDIT <<< used in the footer
    // Each side: the grandparents (blessings line), the parents (hosts, and the
    // "son of / daughter of" line) and the relation word printed before the parents.
    groom: {                                                                   // >>> EDIT <<<
      grandparents: 'Shri Harish Chandra & Smt. Kamla Devi Sharma',
      parents: 'Shri Rajesh & Smt. Sunita Sharma',
      relation: 'son of',
    },
    bride: {                                                                   // >>> EDIT <<<
      grandparents: 'Shri Ramesh Chandra & Smt. Shanti Devi Kapoor',
      parents: 'Shri Vikram & Smt. Anjali Kapoor',
      relation: 'daughter of',
    },
  },

  // ------------------------------------------------------------ Wedding date
  wedding: {
    // The countdown target: usually the start of the pheras. ISO date-time WITH offset.
    date: '2027-02-13T19:30:00+05:30', // >>> EDIT <<<
    // Offset used for every event when generating the .ics file. Must match the line above.
    utcOffset: '+05:30',               // >>> EDIT <<<
  },

  // ------------------------------------------------------------- Main venue
  venue: {
    name: 'Ivory Garden Haveli',                                               // >>> EDIT <<<
    city: 'Jaipur',                                                            // >>> EDIT <<<
    address: '12 Rose Lane, Civil Lines, Jaipur, Rajasthan 302006',            // >>> EDIT <<<
    mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',                     // >>> EDIT <<<
  },

  // ------------------------------------------------------------- The box
  // Colour preset for the invitation box: 'maroon', 'ivory' or 'emerald'.
  // Edit the presets below to change velvet, foil, lining, wax or backdrop colours.
  box: { color: 'maroon' },                                                    // >>> EDIT <<<

  // ---------------------------------------------------------------- Story text
  story: {
    intro: {
      invocation: '॥ श्री गणेशाय नमः ॥',   // top of the card; remove the string to hide it
      // The shloka under the Ganesh: one string per printed line.
      shloka: ['वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ ।', 'निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥'],
      title: 'शुभ विवाह',                // heading for screen readers, and the lid
      titleLang: 'hi',
      blessingsLabel: 'With the blessings of',
      hostsLine: 'request the pleasure of your company at the auspicious wedding ceremony of',
      // The printed welcome line from relatives. Leave `names` empty to hide it.
      welcome: { label: 'Swagatotsuk:', names: ['Aakash & Neha Sharma', 'Rohan & Pooja Kapoor', 'all the cousins'] }, // >>> EDIT <<<
      // Optional. Leave `names` empty to hide it.
      compliments: { label: 'Best compliments from', names: [] },             // >>> EDIT <<<
      label: 'Invitation',       // shown in the chapter indicator
      // The invitation card: ivory paper, vermilion names, gold foil.
      palette: { paper: '#ecdcb8', ink: '#1c0f08', accent: '#9a1d17', rule: '#98701a', frame: '#b3261e' },
    },
    finale: {
      title: 'The invitation and the four days in full',   // read by screen readers only
      countdownTitle: 'Until the pheras begin',
    },
  },

  // ----------------------------------------------------------------- Events
  // One entry per ceremony. `palette` colours the printed card for that chapter:
  //   paper = card stock colour, ink = body text, accent = names and dates,
  //   rule = the gold or silver foil (border, corners, motif, headings),
  //   frame = the thick outer border (defaults to rule)
  // `vignette` is optional: haldi, mehendi, sangeet, shaadi or reception picks the
  // illustration inside the arch (it defaults to the one matching `id`).
  events: [
    {
      id: 'haldi',
      name: 'Haldi',
      localName: 'हल्दी',
      localLang: 'hi',
      date: '2027-02-11',
      time: '10:00',
      endTime: '13:00',
      venue: 'The Aangan, Ivory Garden Haveli',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Wear yellow, or anything you are happy to see stained',
      blurb: 'The family applies turmeric to Aarav and Meera in turn, with the songs the aunts have been rehearsing for weeks.',
      palette: { paper: '#8a5608', ink: '#fff3d8', accent: '#ffd978', rule: '#e6bf62', frame: '#d9a93f' },
    },
    {
      id: 'mehendi',
      name: 'Mehendi',
      localName: 'मेहंदी',
      localLang: 'hi',
      date: '2027-02-11',
      time: '15:00',
      endTime: '19:00',
      venue: 'The Neem Lawn, Ivory Garden Haveli',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Greens and rust, light cotton',
      blurb: 'Henna artists work through the afternoon under the neem tree. Somewhere in Meera’s design are Aarav’s initials.',
      palette: { paper: '#2e3b1a', ink: '#f3eed8', accent: '#e9cf7a', rule: '#d6b95e', frame: '#c9a94a' },
    },
    {
      id: 'sangeet',
      name: 'Sangeet',
      localName: 'संगीत',
      localLang: 'hi',
      date: '2027-02-12',
      time: '19:00',
      endTime: '23:30',
      venue: 'Rang Mahal, Ivory Garden Haveli',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Jewel tones, and shoes you can dance in',
      blurb: 'An evening of dholak and dance. Both families have prepared acts, and no one has agreed to judge them.',
      palette: { paper: '#561349', ink: '#f8eadb', accent: '#f2c862', rule: '#e6bf62', frame: '#d9a93f' },
    },
    {
      id: 'shaadi',
      name: 'Shaadi',
      localName: 'विवाह',
      localLang: 'hi',
      date: '2027-02-13',
      time: '19:30',
      endTime: '23:30',
      venue: 'The Mandap Lawn, Ivory Garden Haveli',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Traditional, in ivory, red or gold. Please leave black at home',
      blurb: 'The baraat arrives at 7:30. Seven rounds around the sacred fire follow, then the sindoor and the blessing of both families.',
      palette: { paper: '#781513', ink: '#fcefd6', accent: '#f6cf6a', rule: '#eec56a', frame: '#dcae48' },
    },
    {
      id: 'reception',
      name: 'Reception',
      localName: 'स्वागत समारोह',
      localLang: 'hi',
      date: '2027-02-14',
      time: '20:00',
      endTime: '23:30',
      venue: 'The Terrace, Ivory Garden Haveli',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Evening formal, black tie welcome',
      blurb: 'Dinner on the terrace, hosted by both families, with the newly married couple.',
      palette: { paper: '#161a3b', ink: '#f2e8d2', accent: '#ecc15f', rule: '#d9b05a', frame: '#cfa447' },
    },
  ],

  // ------------------------------------------------------------------ Extras
  hashtag: '#AaravWedsMeera', // >>> EDIT <<< shown under the cards when WebGL is unavailable

  // Background music. Leave `url` empty ('') to hide the music button.
  // Use a direct link to an .mp3/.m4a you have the right to use, e.g. 'assets/our-song.mp3'.
  music: { url: '', volume: 0.5 },

  // ----------------------------------------------------------------- Palette
  // Base colours for the loading screen and the flat page (when WebGL is unavailable).
  palette: {
    ivory: '#f6ecd6',
    ink: '#2a1810',
    vermilion: '#b3261e',
    gold: '#8a6414',      // gold used as text or rules on ivory (darkened for contrast)
    night: '#161a3b',
  },

  // ---------------------------------------------------------- UI text labels
  // Translate or reword any of these. {name}, {a}, {b}, {i}, {n} are replaced automatically.
  ui: {
    skipLink: 'Skip to the invitation',
    loading: 'Preparing the invitation',
    scrollHint: 'Scroll to open',
    guestGreeting: 'Dear {name},',
    muhurat: 'Muhurat',
    when: 'When',
    where: 'Where',
    dressCode: 'Dress',
    viewMap: 'Open map',
    addToCalendar: 'Add to calendar',
    calendarSaved: 'Calendar file downloaded',
    chapterOf: '{i} / {n}',
    days: 'Days',
    hours: 'Hours',
    minutes: 'Minutes',
    seconds: 'Seconds',
    countdownLabel: 'Countdown to the pheras',
    countdownSoon: 'The pheras are today.',
    countdownNow: 'The wedding is under way.',
    countdownPast: 'Aarav and Meera are married. Thank you for being there.',
    musicPlay: 'Play music',
    musicPause: 'Pause music',
    musicError: 'Could not play the music',
    tilt: 'Tilt the card with your phone',
    footer: 'Hosted by the {a} and {b} families',
  },
};

/**
 * Box colour presets (choose one with `box.color`).
 *   velvet / velvetSheen  the lid and sides, and the highlight on the pile
 *   lining                the silk inside the box
 *   foil                  gold (or silver) used on the lid and trim
 *   seal                  the wax seal
 *   surface               the linen the box rests on
 *   hud                   text colour for the page chrome over that linen
 */
export const boxPresets = {
  maroon: { velvet: '#4a0b19', velvetSheen: '#8c3347', lining: '#efe3cc', foil: '#e9c777', seal: '#7a0c13', surface: '#c9bda9', hud: '#2a1810' },
  ivory: { velvet: '#e8dcc3', velvetSheen: '#ffffff', lining: '#f7f0e0', foil: '#c9a04a', seal: '#8c1c1a', surface: '#9f9382', hud: '#241710' },
  emerald: { velvet: '#0d4636', velvetSheen: '#3f9478', lining: '#f1e6cf', foil: '#e9c777', seal: '#6f0d17', surface: '#d3c6b1', hud: '#1d1a12' },
};
