/* Starting points for a journal entry, for the days when there is something to write but no way in.
   Works in the app and in Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JournalPrompts = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const GROUPS = [
    { name: 'Easy starts', list: [
      'What is on my mind right now?',
      'Three things I noticed today.',
      'How am I, honestly, at this exact moment?',
      'What happened today that I do not want to forget?',
      'The best part of today was...',
      'The hardest part of today was...',
      'If today had a title, what would it be?',
      'Something small that made me smile.',
      'What did I need today, and did I get it?',
      'Describe this moment: where I am, what I hear, what I can smell.',
    ] },
    { name: 'Looking back', list: [
      'A day from my childhood I can still see clearly.',
      'Someone who shaped who I am, and what they gave me.',
      'A decision I am glad I made, and what it led to.',
      'Something I used to believe that I no longer do.',
      'A place I miss, and what it felt like to be there.',
      'The last time I laughed until it hurt.',
      'What would I tell myself from five years ago?',
      'A mistake that taught me something useful.',
      'A meal, song or smell that takes me straight back to another time.',
      'What have I outgrown?',
    ] },
    { name: 'Looking forward', list: [
      'What do I want more of this month, and less of?',
      'One small thing I could do tomorrow that my future self would thank me for.',
      'If nothing stood in my way, what would I be working on?',
      'Where do I want to be a year from now, and what is the first step?',
      'What am I putting off, and what is it really about?',
      'Something I am looking forward to.',
      'What would a really good week look like?',
      'A habit I want to build, and why it matters to me.',
      'What am I curious about lately?',
      'Write a short note to myself to read in a year.',
    ] },
    { name: 'Feelings', list: [
      'What am I worried about, and what is actually in my control?',
      'What is draining my energy at the moment, and what is refilling it?',
      'Something I am proud of that no one knows about.',
      'What am I avoiding feeling?',
      'When did I feel most like myself recently?',
      'What would make tomorrow a little easier?',
      'Something I need to forgive, in me or in someone else.',
      'What am I grateful for that I usually take for granted?',
      'Three people I am glad exist, and why.',
      'What is one thing I can let go of today?',
    ] },
    { name: 'People', list: [
      'A conversation I keep thinking about.',
      'Someone I would like to talk to more, and what I would say.',
      'A kind thing someone did for me recently.',
      'What do I wish people understood about me?',
      'Someone I miss.',
      'A person I admire, and what exactly I admire in them.',
      'How have my closest relationships changed lately?',
      'What do the people around me need from me right now?',
    ] },
    { name: 'Work and ideas', list: [
      'What did I make progress on, however small?',
      'What is the problem I keep circling, and what have I not tried yet?',
      'What am I learning right now?',
      'An idea I do not want to lose.',
      'What does a good day of work feel like for me?',
      'If I could change one thing about how I spend my days, what would it be?',
      'A question I wish I knew the answer to.',
      'What would I do differently if no one were watching?',
    ] },
    { name: 'Senses and places', list: [
      'Describe the room I am in as if for someone who has never seen it.',
      'The weather today and what it did to my mood.',
      'A walk I took recently: what I saw, who I passed, what I thought about.',
      'The sounds around me right now, one by one.',
      'What does my ideal morning look like, in detail?',
      'A place I would like to go back to, and what I would do there.',
      'Something ordinary that looked beautiful today.',
    ] },
  ];
  const all = [].concat(...GROUPS.map((g) => g.list));
  // A prompt that was not offered recently. Pass the ones already seen to avoid repeats until all have been shown.
  function pick(seen, rand) {
    rand = rand || Math.random;
    let pool = all.filter((p) => !(seen || []).includes(p));
    if (!pool.length) pool = all.slice();
    return pool[Math.floor(rand() * pool.length)];
  }
  return { GROUPS, all, pick };
});
