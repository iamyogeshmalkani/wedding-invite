/**
 * ============================================================================
 *  WEDDING INVITATION — ALL EDITABLE CONTENT LIVES IN THIS FILE
 * ============================================================================
 *  Everything marked  >>> EDIT <<<  is placeholder content. Replace it with
 *  your own. No other file needs to change for a normal invitation.
 *
 *  Tip: keep the quotes and commas intact. Dates use ISO format (YYYY-MM-DD).
 *  Times use 24h "HH:MM". All text is inserted with textContent, so it is safe
 *  to use symbols such as & < > in any string.
 * ============================================================================
 */
export const config = {
  // ---------------------------------------------------------------- Page meta
  // (Also edit the <title>/<meta> tags in index.html — social crawlers do not run JS.)
  meta: {
    title: 'Aarav & Meera — Wedding Invitation',          // >>> EDIT <<<
    description: 'Aarav & Meera are getting married. Join us on 14 February 2027.', // >>> EDIT <<<
  },

  // Locale used for formatting dates & times (e.g. 'en', 'en-GB', 'hi', 'fr').
  locale: 'en',

  // --------------------------------------------------------------- The couple
  couple: {
    first: 'Aarav',    // >>> EDIT <<<
    second: 'Meera',   // >>> EDIT <<<
    monogram: 'A & M', // shown on the loading screen and top bar
  },

  // ------------------------------------------------------------ Wedding date
  wedding: {
    // Full ISO date-time WITH timezone offset. Drives the countdown & big date.
    date: '2027-02-14T17:00:00+05:30', // >>> EDIT <<<
    // The offset used for every event below when generating the .ics calendar file.
    utcOffset: '+05:30',               // >>> EDIT <<< (must match the offset above)
  },

  // ------------------------------------------------------------- Main venue
  venue: {
    name: 'The Ivory Garden Palace',                                  // >>> EDIT <<<
    address: '12 Rose Lane, Civil Lines, Jaipur, Rajasthan 302006, India', // >>> EDIT <<<
    mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',            // >>> EDIT <<<
  },

  // ---------------------------------------------------------------- Story text
  // One block per chapter. `eyebrow` is the small gold line above the title.
  story: {
    intro: {
      eyebrow: 'Together with their families',
      text: 'request the joy of your company as they begin their forever.',
    },
    meet: {
      eyebrow: 'Chapter One',
      title: 'How we met',
      text: 'Two lanterns, one crowded festival night. A borrowed lighter, a shared laugh, and a conversation that simply never ended.', // >>> EDIT <<<
    },
    proposal: {
      eyebrow: 'Chapter Two',
      title: 'The proposal',
      text: 'On a moonlit hill above the city, with the whole sky listening, one question — and the easiest yes of her life.', // >>> EDIT <<<
    },
    venue: {
      eyebrow: 'Chapter Three',
      title: 'The celebration awaits',
      text: 'Under a canopy of marigolds and a thousand fairy lights, we will promise each other everything. Come and be part of it.', // >>> EDIT <<<
    },
    events: {
      eyebrow: 'Chapter Four',
      title: 'The festivities',
    },
    finale: {
      eyebrow: 'Save the date',
      text: 'We cannot wait to celebrate with you. Your presence is the greatest gift.', // >>> EDIT <<<
    },
  },

  // ----------------------------------------------------------------- Events
  // Add, remove or reorder freely (the 3D scene adapts to any number, 1–8 works best).
  // name, date (YYYY-MM-DD), time + endTime (24h HH:MM), venue, address, mapUrl, dressCode
  events: [
    {
      name: 'Mehendi & Haldi',
      date: '2027-02-12',
      time: '11:00',
      endTime: '15:00',
      venue: 'The Ivory Garden Palace — Lawns',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Yellow & pastels',
      description: 'Henna, laughter and turmeric-stained smiles.',
    },
    {
      name: 'Sangeet Night',
      date: '2027-02-13',
      time: '19:00',
      endTime: '23:30',
      venue: 'The Ivory Garden Palace — Grand Ballroom',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Indo-western, jewel tones',
      description: 'Music, dance-offs and too much dessert.',
    },
    {
      name: 'The Wedding',
      date: '2027-02-14',
      time: '17:00',
      endTime: '21:00',
      venue: 'The Ivory Garden Palace — Mandap Lawn',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Traditional — ivory & gold',
      description: 'The vows, the pheras, the happily-ever-after.',
    },
    {
      name: 'Reception',
      date: '2027-02-15',
      time: '19:30',
      endTime: '23:00',
      venue: 'The Ivory Garden Palace — Terrace',
      address: '12 Rose Lane, Civil Lines, Jaipur',
      mapUrl: 'https://maps.google.com/?q=Jaipur+Rajasthan',
      dressCode: 'Black tie / evening gowns',
      description: 'Dinner under the stars to toast the newlyweds.',
    },
  ],

  // -------------------------------------------------------------------- RSVP
  rsvp: {
    // International format, digits only, no "+" or spaces. e.g. India 91 + number.
    whatsappPhone: '919999999999', // >>> EDIT <<<
    maxGuests: 10,
  },

  // ------------------------------------------------------------------ Extras
  hashtag: '#AaravWedsMeera', // >>> EDIT <<<

  // Background music. Leave `url` empty ('') to hide the music button entirely.
  // Use a direct link to an .mp3/.m4a you have the right to use, e.g. 'assets/our-song.mp3'.
  music: {
    url: '',
    volume: 0.5,
  },

  // ----------------------------------------------------------------- Palette
  // Hex colours. They drive both the CSS theme and the 3D world.
  palette: {
    nightDeep: '#050818', // top of the night sky, deepest shadows
    night: '#0d1233',     // main night blue
    plum: '#2a1347',      // plum mid-tones
    dusk: '#6b2f6a',      // dusk magenta
    blush: '#f3a7b5',     // petals, soft rose
    gold: '#f2c879',      // primary accent, glows
    goldDeep: '#c99a3e',  // metallic gold
    ivory: '#fff5e1',     // text & highlights
  },

  // ---------------------------------------------------------- UI text labels
  // Translate / reword any of these. `{couple}`, `{name}` are replaced automatically.
  ui: {
    skipLink: 'Skip to the invitation',
    loading: 'Preparing your invitation…',
    scrollHint: 'Scroll to begin',
    guestGreeting: 'Dear {name},',
    chapter: 'Event {i} of {n}',
    when: 'When',
    where: 'Where',
    dressCode: 'Dress code',
    viewMap: 'View map',
    venueTitle: 'The venue',
    addToCalendar: 'Add to calendar',
    share: 'Share invitation',
    shareText: 'You are invited to the wedding of {couple}!',
    linkCopied: 'Link copied to clipboard',
    shareFailed: 'Copy this link to share',
    calendarSaved: 'Calendar file downloaded',
    days: 'Days',
    hours: 'Hours',
    minutes: 'Minutes',
    seconds: 'Seconds',
    countdownLabel: 'Countdown to the wedding',
    countdownSoon: 'Today is the big day!',
    countdownNow: 'The celebration is happening right now!',
    countdownPast: 'We are married — thank you for celebrating with us!',
    musicPlay: 'Play music',
    musicPause: 'Pause music',
    musicError: 'Could not play the music',
    footer: 'Made with love',
    rsvp: {
      title: 'Kindly reply',
      intro: 'Let us know if you can make it so we can save you a seat.',
      name: 'Your name',
      attending: 'Will you attend?',
      yes: 'Joyfully accept',
      no: 'Regretfully decline',
      guests: 'Number of guests',
      message: 'A message for the couple (optional)',
      submit: 'Send RSVP via WhatsApp',
      hint: 'Opens WhatsApp with your reply already written — just press send.',
      nameRequired: 'Please enter your name.',
      notConfigured: 'RSVP is not available right now.',
      header: 'RSVP — {couple}',
      lineName: 'Name',
      lineAttending: 'Attending',
      lineGuests: 'Guests',
      lineMessage: 'Message',
      yesText: 'Yes, joyfully accepting',
      noText: 'Sorry, unable to attend',
    },
  },
};
