/* Rumi's mind — personality, wording and memory use. Pure logic, no DOM.
 *
 * - Six configurable personality traits colour every message.
 * - Three speaking styles (cutesy / natural / calm) and an emoji switch.
 * - The saved name is used only occasionally (never in every message).
 * - Saved memories are quoted transparently ("you told me…"), at most
 *   occasionally, and only from categories the user left enabled.
 * - Task lines are built ONLY from real task data passed in; nothing is invented.
 */
(function (global) {
  'use strict';

  /* '{n}' = how she addresses the user, '{t}' = task title, '{m}' = a saved memory, '{c}' = a count. */
  var P = {
    greetMorning: { base: ['Good morning! Ready for today? ☀️', 'Morning! I saved you a sunny spot.'], named: ['Good morning, {n}! Ready for today? ☀️', 'Morning, {n}! Let’s have a good one.'], dramatic: ['The sun rises… and so do you! Finally! ☀️'], calm: ['Good morning. Take it one gentle step at a time.'], teasing: ['Oh, you’re up. Impressive. ☀️'] },
    greetDay: { base: ['Hi hi! Nice to see you!', 'Hewwooo! 💗'], named: ['Hi {n}! I was just thinking about you.', 'Hey {n}! 💗'], playful: ['Boo! Did I scare you? Hehe!'], calm: ['Hello. I’m glad you’re here.'], teasing: ['Look who remembered I exist 😏'] },
    greetEvening: { base: ['Good evening! How was your day?', 'Evening! Cozy time?'], named: ['Good evening, {n}! How was your day?', 'Hi {n}, cozy evening?'], calm: ['Good evening. You’ve done enough today.'], dramatic: ['Evening falls… and you appear! 🌙'] },
    greetNight: { base: ['It’s so late… shouldn’t we rest soon? 🌙', '*yaaawn* Hi… late night, huh?'], named: ['Hey {n}… it’s late. Be gentle with yourself 🌙'], calm: ['It’s late. Rest is productive too.'], teasing: ['Still up? Bold of you. 🌙'] },
    wave: { base: ['*waves* Welcome to my little home! 💗', 'You’re here! Come in, come in!'], named: ['*waves* Welcome home, {n}! 💗'], playful: ['Surprise! I redecorated. (I didn’t.)'], dramatic: ['You’ve entered my domain! …cozy, right?'] },
    goodbye: { base: ['Bye bye! Come back soon! 👋', 'See you later!'], named: ['Bye {n}! Come back soon! 👋'], teasing: ['Fine, go. I’ll just… be here. Waiting. 😏'], calm: ['Take care. I’ll be here.'] },
    studio: { base: ['Ooh, a makeover? 👀', 'What are we changing? I’m curious!'], playful: ['Make me fabulous!'], dramatic: ['A transformation arc! 🎬'] },
    settingsCurious: { base: ['Ooh, customizing the phone? 👀', 'What are you tweaking?'], playful: ['Can I help press buttons?'] },
    musicStart: { base: ['Ooh, music! 🎧', 'Headphones on! 🎧', 'Yay, tunes!'], named: ['Music time, {n}! 🎧'], playful: ['Dance party? Dance party!'], calm: ['Nice. A little music helps.'], cheerful: ['Yay, a soundtrack for today! 🎶'], teasing: ['Is this your “focus” playlist? 😏'] },
    musicFav: { base: ['I remember you like {m}! 🎧'], named: ['I remember you like {m}, {n}! 🎧'] },
    musicTrack: { base: ['Ooh, a new song!', 'This one’s catchy~', 'Next track! 🎶'], playful: ['Plot twist: new song!'], dramatic: ['A NEW SONG enters the arena!'] },
    musicBack: { base: ['You were listening to music again hehe 🎧'], named: ['{n}’s on a music streak again hehe 🎧'] },
    musicEnd: { base: ['Aww, the music stopped.', 'That was nice. 🎧'], calm: ['A quiet moment. Lovely.'] },
    todoReminder: { base: ['Up next: “{t}”. You can do it! 💪', 'Don’t forget: “{t}”.', 'Next thing on your list: “{t}” ✨'], named: ['{n}, up next: “{t}”. You’ve got this! 💪'], teasing: ['“{t}” is still waiting… just saying 😏'], calm: ['When you’re ready: “{t}”. No rush.'], cheerful: ['“{t}” is next — you’ll nail it! ✨'] },
    todoToday: { base: ['“{t}” is due today. Let’s do it!'], teasing: ['“{t}” is due today. Tick tock 😏'], calm: ['“{t}” is due today. One step at a time.'] },
    todoClear: { base: ['Nothing pending right now. 🎉', 'Your to-do list is clear!'], cheerful: ['All clear! You’re amazing! 🎉'] },
    todoDone: { base: ['YAY! You did it! 🎉', 'Task complete! So proud of you! ✨', 'One down! Amazing! 💗'], named: ['Yay {n}, you did it! 🎉'], dramatic: ['IT IS DONE. The crowd goes wild! 🎊'], teasing: ['Look at you being productive 😏✨'], calm: ['Well done. Take a breath. 🌸'], playful: ['Confetti time! 🎉'] },
    todoAllDone: { base: ['Everything’s done?! Time to celebrate! 🎊', 'List cleared! You’re a star! 🌟'], dramatic: ['THE LIST HAS BEEN CONQUERED! 👑'] },
    todoOverdue: { base: ['Hmph! “{t}” missed its day… but you can still get back on track! 💪', 'A task slipped by. No worries, let’s catch up together!'], teasing: ['Hehe, “{t}” is a bit late… I won’t tell. 😏 Let’s fix it?'], dramatic: ['A deadline has passed! The horror! …kidding. Let’s catch up!'], calm: ['Something is overdue. That’s okay — pick one small step.'], cheerful: ['A bit behind? That’s fine! You can catch up! ✨'] },
    todoOverdueMany: { base: ['💢 You have {c} overdue tasks! Hmph… but I believe in you. One small step?', 'Hmph! {c} things are late. Let’s pick the easiest one together! 💪'], calm: ['{c} tasks are overdue. Start with just one.'] },
    supportive: { base: ['You’re doing great. Really.', 'Small steps still count! 💗', 'Proud of you, no matter what.', 'Drink some water? Hydration! 💧'], named: ['{n}, you’re doing better than you think. 💗'], calm: ['Breathe in… breathe out. You’re okay. 🌸'], cheerful: ['You’ve got this! Go go go! ✨'], playful: ['Reminder: you’re awesome. That’s it. That’s the message.'], teasing: ['Posture check! …yes, you. 😏'] },
    thought: { base: ['I wonder what clouds taste like…', '*hums softly*', 'Do cats dream of bows?', 'Snacks would be nice…', 'The world is so big and I am so small~'], playful: ['I could knock something over. But I won’t. …Maybe.'], dramatic: ['Sometimes I stare at nothing and feel PROFOUND.'], calm: ['It’s a peaceful day.'] },
    notesSaved: { base: ['Saved! Your notes are safe. 📝', 'Writing things down is smart! ✏️'], teasing: ['Ooh, important thoughts? 😏'] },
    gallery: { base: ['Ooh, pretty pictures! 📷', 'Look at all those memories!'], playful: ['Is that me in the background? No? Rude.'] },
    browser: { base: ['Back from the internet? Find anything fun? 🌐', 'Welcome back! Anything good out there?'], teasing: ['Down a rabbit hole again? 😏'] },
    gameStart: { base: ['Ready, set, go! 🎮', 'Let’s goooo!'] },
    gameWin: { base: ['You WON! 🏆 Amazing!', 'Victory! I knew you could! 🎉'], dramatic: ['A LEGEND IS BORN! 🏆'] },
    gameLose: { base: ['Aww, so close! Try again? 💪', 'Good game! Again?'] },
    download: { base: ['Download finished! 📥', 'Your download is ready!'] },
    alarm: { base: ['Ring ring! ⏰ Your alarm!', 'Time’s up! ⏰'] },
    calendar: { base: ['Heads up: “{t}” is coming up! 📅'], named: ['{n}, “{t}” is coming up! 📅'] },
    batteryLow: { base: ['I’m getting sleepy… your battery is low 🔋', 'Low battery… let’s save some energy. 💤'], calm: ['Battery’s low. I’ll move slowly. 💤'] },
    batteryOk: { base: ['Ahh, charging! Energy restored! ⚡', 'Yay, power! ⚡'] },
    weatherRain: { base: ['It’s rainy out there! ☔ Stay cozy!'] }, weatherSun: { base: ['It’s sunny! Shades on! 😎'] }, weatherCold: { base: ['Brrr, it’s cold! Scarf time! 🧣'] },
    dateToday: { base: ['Today is special: {m} 🎈'], named: ['{n}, today is special: {m} 🎈'] },
    dateTomorrow: { base: ['Tomorrow: {m} 📅 I’m excited!'] },
    memGoal: { base: ['How is “{m}” going? I’m cheering for you! 📣'], calm: ['No pressure on “{m}”. Just one small step today.'] },
    memPref: { base: ['I remembered: {m} 💭'] },
    memAbout: { base: ['You told me: {m}. I remembered! 💭'] },
    memNote: { base: ['You asked me to remember: “{m}” 📝'] },
    saved: { base: ['Saved! I’ll remember that. 💾', 'Got it! Tucked away safely. 💗'], named: ['Got it, {n}! Tucked away safely. 💗'] },
    focus: { base: ['Focus mode! I’ll be quiet. 🤫'] },
    // used to feed the floating companion's brain with personality-aware lines
    tap: { base: ['Hmm?', 'Yes?', 'Boop!', 'Hehe!'], playful: ['Boop! Boop! Hehe!'], dramatic: ['You touched me?! Bold.'], calm: ['Hello again.'], teasing: ['Yes? Need something? 😏'], sweet: ['Hehe, hi 💗'], cheerful: ['Hi hi hi!'] },
    pet: { base: ['Pet meeeee!', 'Purrr...', 'Again, again!'], calm: ['Mmm… that’s nice.'], sweet: ['I love headpats 💗'] },
    hug: { base: ['Squishy hug! 💗', 'Don’t let go...'], calm: ['A warm hug. Thank you.'] },
    feed: { base: ['NOM NOM NOM', 'Yummy!', 'For me?! 🍓'] },
    dance: { base: ['La la la~ ♪', 'Watch me go!', 'Wheee!'] },
    greet: { base: ['Hewwooo!', 'Hi hi hi!'] }
  };
  var FLAVOR = {
    sweet: { suf: [' 💗', ' 🌸'], pre: [] }, playful: { suf: [' hehe~', ' 😜'], pre: [] }, cheerful: { suf: [' ✨', '!'], pre: [] },
    dramatic: { suf: [''], pre: ['*gasp* ', 'Oh! ', ''] }, teasing: { suf: [' 😏', ' …just saying.'], pre: [] }, calm: { suf: [' 🌿', ''], pre: [] }
  };
  var EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu;

  function styleText(text, style, emoji) {
    if (style === 'natural') text = text.replace(/Hewwooo?!?/g, 'Hello!').replace(/\bhehe~?/gi, 'haha').replace(/meeeee/g, 'me').replace(/youuu/g, 'you').replace(/\*yaaawn\*/g, '*yawn*');
    if (style === 'calm') text = text.replace(/!+/g, '.').replace(/[A-Z]{4,}/g, function (w) { return w.charAt(0) + w.slice(1).toLowerCase(); });
    if (emoji === false) text = text.replace(EMOJI_RE, '').replace(/\s+([.!?,])/g, '$1').replace(/\s{2,}/g, ' ').trim();
    return text;
  }

  var clip = function (s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

  /* ---------------------------------------------------------- task helpers (real data only) */
  function isPending(t) { return t && !t.completed && String(t.title || '').trim(); }
  function pendingTasks(list) { return (Array.isArray(list) ? list : []).filter(isPending); }
  function overdueTasks(list, today) { return pendingTasks(list).filter(function (t) { return t.due && t.due < today; }); }
  /** Overdue first (oldest), then due today, then upcoming by date, then undated. */
  function nextTask(list, today) {
    var rank = { none: 3, low: 2, medium: 1, high: 0 };
    var scored = pendingTasks(list).map(function (t) {
      var g = !t.due ? 3 : t.due < today ? 0 : t.due === today ? 1 : 2;
      return { t: t, g: g, d: t.due || '9999', p: rank[t.priority] === undefined ? 3 : rank[t.priority], s: t.starred ? 0 : 1 };
    });
    scored.sort(function (a, b) { return a.g - b.g || (a.d < b.d ? -1 : a.d > b.d ? 1 : 0) || a.s - b.s || a.p - b.p; });
    return scored.length ? { task: scored[0].t, group: ['overdue', 'today', 'upcoming', 'undated'][scored[0].g] } : null;
  }
  /** Memories with a real date that is today/tomorrow (yearly ones recur). */
  function datedMemories(mems, date) {
    var out = [], d0 = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    mems.forEach(function (m) {
      if (!m.date) return;
      var p = m.date.split('-').map(Number), when = m.yearly ? new Date(d0.getFullYear(), p[1] - 1, p[2]) : new Date(p[0], p[1] - 1, p[2]);
      var diff = Math.round((when - d0) / 86400000);
      if (diff === 0 || diff === 1) out.push({ memory: m, when: diff === 0 ? 'today' : 'tomorrow' });
    });
    return out;
  }

  function create(opts) {
    var store = opts.store, rng = opts.rng || Math.random, nowFn = opts.now || Date.now, hourFn = opts.hour || function () { return new Date().getHours(); };
    var recent = [], sinceName = 99, lastMemoryAt = 0, lastMemoryId = '';

    function trait() { return store.get().personality.trait; }
    function pick(list) { return list[Math.floor(rng() * list.length)]; }

    function useName() {
      if (!store.addressee()) return false;
      sinceName++;
      if (sinceName >= 5 && rng() < 0.4) { sinceName = 0; return true; }
      return false;
    }

    /** Build a line for a kind. ctx: { t, m, c, forceName, plain } */
    function line(kind, ctx) {
      ctx = ctx || {};
      var pool = P[kind]; if (!pool) return null;
      var tr = trait(), wantName = ctx.forceName || (pool.named && useName());
      var cands = (pool.base || []).slice();
      if (pool[tr]) cands = cands.concat(pool[tr], pool[tr]); // her personality is a little more likely
      if (wantName && pool.named) cands = pool.named.slice();
      var fresh = cands.filter(function (c) { return recent.indexOf(c) === -1; });
      var txt = pick(fresh.length ? fresh : cands);
      recent.push(txt); if (recent.length > 8) recent.shift();
      var settings = store.get().personality;
      txt = txt.replace('{n}', store.addressee() || '').replace('{t}', clip(ctx.t, 38)).replace('{m}', clip(ctx.m, 44)).replace('{c}', String(ctx.c || ''));
      txt = txt.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim();
      if (!ctx.plain && P[kind] && !/^(tap|pet|hug|feed|dance|greet)$/.test(kind) && rng() < 0.3) {
        var f = FLAVOR[tr]; if (f) { var pre = pick(f.pre.length ? f.pre : ['']), suf = pick(f.suf); if (!/[\u{1F300}-\u{1FAFF}]\s*$/u.test(txt)) txt = pre + txt + suf; }
      }
      return styleText(txt, settings.style, settings.emoji);
    }

    /** A saved memory worth mentioning now (rare, never repeated back-to-back, transparent wording). */
    function memoryLine(ctxKind) {
      var t = nowFn();
      if (t - lastMemoryAt < 8 * 60000 || rng() > 0.3) return null;
      var usable = store.memories.list({ usable: true }).filter(function (m) { return m.id !== lastMemoryId; });
      var want = ctxKind === 'music' ? ['favorites'] : ctxKind === 'supportive' ? ['goals', 'preferences', 'about'] : ['goals', 'preferences', 'about', 'notes', 'favorites'];
      var pool = usable.filter(function (m) { return want.indexOf(m.category) >= 0 && !m.date; });
      if (!pool.length) return null;
      var m = pick(pool), kind = { favorites: ctxKind === 'music' ? 'musicFav' : 'memPref', goals: 'memGoal', preferences: 'memPref', about: 'memAbout', notes: 'memNote' }[m.category];
      lastMemoryAt = t; lastMemoryId = m.id;
      return line(kind, { m: m.text });
    }

    function dateLines(date) {
      return datedMemories(store.memories.list({ usable: true }), date || new Date()).map(function (d) { return line(d.when === 'today' ? 'dateToday' : 'dateTomorrow', { m: d.memory.text, plain: true }); });
    }

    function greetKind(h) { h = h === undefined ? hourFn() : h; return h >= 23 || h < 5 ? 'greetNight' : h < 12 ? 'greetMorning' : h < 18 ? 'greetDay' : 'greetEvening'; }

    /** A baseline expression suggested by time of day / energy / activity. */
    function baselineMood(ctx) {
      ctx = ctx || {}; var h = ctx.hour === undefined ? hourFn() : ctx.hour;
      if (ctx.lowBattery) return 'sleepy';
      if (ctx.quiet || h >= 23 || h < 5) return 'sleepy';
      if (ctx.musicPlaying) return 'happy';
      if (ctx.energy !== undefined && ctx.energy < 25) return 'sleepy';
      return 'idle';
    }

    /** lineProvider for the floating companion's interaction brain: same kinds, her personality. */
    function provider(kind) {
      if (!P[kind]) return null;
      return line(kind, { plain: true });
    }

    return { nextTask: nextTask, pendingTasks: pendingTasks, overdueTasks: overdueTasks, line: line, memoryLine: memoryLine, dateLines: dateLines, greetKind: greetKind, baselineMood: baselineMood, provider: provider, kinds: Object.keys(P) };
  }

  global.ShytphoneRumiMind = { create: create, POOLS: P, styleText: styleText, nextTask: nextTask, overdueTasks: overdueTasks, pendingTasks: pendingTasks, datedMemories: datedMemories };
})(typeof window !== 'undefined' ? window : globalThis);
