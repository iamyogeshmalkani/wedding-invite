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
 *  Ceremony ids drive the 3D world. Use any of these, in any order you like
 *  (the journey always runs in this order, and a missing id is skipped):
 *    haldi, mehendi, sangeet, shaadi, reception
 *  `reception` is shown in the final chapter, with the schedule and countdown.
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
    families: ['Sharma', 'Kapoor'], // >>> EDIT <<< used in the invitation line and footer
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

  // ---------------------------------------------------------------- Story text
  story: {
    intro: {
      blessing: '॥ श्री गणेशाय नमः ॥',   // shown above the names; remove the string to hide it
      title: 'शुभ विवाह',                // the Devanagari heading (or any regional script)
      titleLang: 'hi',
      // {families} becomes "The Sharma and Kapoor families" (see ui.families).
      invitation: '{families} invite you to the wedding of their children,',
      closing: 'and to the four days that lead up to it.',
      hint: 'Scroll to open the doors',
      // The invitation card: ivory paper, vermilion frame, gold foil rules.
      palette: { paper: '#f6ecd6', ink: '#2a1810', accent: '#b3261e', rule: '#a07a1c', frame: '#b3261e' },
    },
    finale: {
      title: 'The reception and the days in full',   // read by screen readers only
      scheduleTitle: 'The four days',
      countdownTitle: 'Until the pheras begin',
    },
  },

  // ----------------------------------------------------------------- Events
  // One entry per ceremony. `palette` colours the printed card for that chapter:
  //   paper = card colour, ink = text, accent = headings and the button,
  //   rule = inner hairline, corner ornaments and the motif (the "foil"),
  //   frame = the thick outer border (defaults to rule)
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
  hashtag: '#AaravWedsMeera', // >>> EDIT <<<

  // Background music. Leave `url` empty ('') to hide the music button.
  // Use a direct link to an .mp3/.m4a you have the right to use, e.g. 'assets/our-song.mp3'.
  music: { url: '', volume: 0.5 },

  // ----------------------------------------------------------------- Palette
  // Base colours for the page chrome (top bar, loader, toast).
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
    loading: 'Opening the doors',
    guestGreeting: 'Dear {name},',
    families: 'The {a} and {b} families',
    when: 'When',
    where: 'Where',
    dressCode: 'Dress',
    viewMap: 'Open map',
    venueTitle: 'The venue',
    addToCalendar: 'Add all dates to your calendar',
    calendarSaved: 'Calendar file downloaded',
    days: 'Days',
    hours: 'Hours',
    minutes: 'Minutes',
    seconds: 'Seconds',
    countdownLabel: 'Countdown to the pheras',
    countdownSoon: 'The pheras are today.',
    countdownNow: 'The wedding is under way.',
    countdownPast: 'Aarav and Meera are married. Thank you for being there.',
    pheras: 'Pheras',
    pheraProgress: '{i} of {n} rounds',
    musicPlay: 'Play music',
    musicPause: 'Pause music',
    musicError: 'Could not play the music',
    backToTop: 'Back to the doors',
    footer: 'Hosted by the {a} and {b} families',
  },
};
