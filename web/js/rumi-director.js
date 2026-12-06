/* Rumi's director — the single runtime that decides how she reacts.
 *
 * It listens to the shared activity bus (ShytphoneActivity), consults the
 * shared store (settings, quiet hours, memories) and the mind (wording), and
 * then broadcasts ONE reaction with store.perform(). Rumi's Home and the
 * floating companion both render that same reaction, so there is no duplicated
 * companion logic. It also owns the shared interaction brain (affection,
 * tap/pet/hug behaviour) and the occasional spontaneous moments.
 *
 * Rules it enforces: reactions/sources can be switched off, quiet hours and
 * Focus mode silence everything non-essential, messages are rate-limited per
 * frequency preset, and nothing about tasks or music is ever invented.
 */
(function (global) {
  'use strict';

  var APP_LABEL = {
    rumi: 'Hanging out at home 🏠', music: 'Listening along 🎧', musicV2: 'Listening along 🎧', todo: 'Checking your tasks 📝', notes: 'Reading your notes 📖', gallery: 'Looking at photos 📷',
    browser: 'Browsing along 🌐', settings: 'Peeking at settings ⚙️', clock: 'Watching the clock ⏰', goals: 'Cheering on your goals 🎯', journal: 'Keeping your journal company ✏️', widgets: 'Admiring widgets ✨'
  };
  var GATE = { settings: 'settings', gallery: 'gallery', browser: 'browser', notes: 'notes', clock: 'clock', todo: 'todo' };
  var GAP = { calm: 90000, normal: 45000, chatty: 20000 };
  var DAILY = [
    { text: 'Drink a glass of water today. Hydration is cute. 💧', cta: 'Done!' }, { text: 'Stretch your shoulders for ten seconds. 🌿', cta: 'Stretched!' },
    { text: 'Pick one tiny thing to finish today. Just one! ✨', cta: 'Picked!' }, { text: 'Look away from the screen and find something green. 🪴', cta: 'Found it!' },
    { text: 'Say something kind to someone today. 💌', cta: 'Will do!' }, { text: 'Take three slow breaths with me. 🌸', cta: 'Breathed!' },
    { text: 'Tidy one small corner of your space. 🧺', cta: 'Tidied!' }, { text: 'Listen to a song that makes you smile. 🎶', cta: 'Smiling!' },
    { text: 'Step outside for a minute if you can. ☀️', cta: 'Went out!' }, { text: 'Write down one thing you’re grateful for. 📝', cta: 'Wrote it!' },
    { text: 'Be proud of one thing you did this week. 🌟', cta: 'Proud!' }, { text: 'Rest your eyes for a moment. 😌', cta: 'Rested!' },
    { text: 'Dance for one song. No one is watching. 💃', cta: 'Danced!' }, { text: 'Message a friend just to say hi. 👋', cta: 'Sent!' }
  ];

  function create(opts) {
    var store = opts.store, mind = opts.mind, bus = opts.bus, Brain = opts.Brain;
    var rng = opts.rng || Math.random, nowFn = opts.now || Date.now, dateFn = opts.date || function () { return new Date(); };
    var todosFn = opts.todos || function () { var T = global.ShytphoneTodos; return T && T.list ? T.list() : null; };
    var env = opts.env || {
      hidden: function () { return typeof document !== 'undefined' && document.hidden; },
      blocked: function () { return typeof document !== 'undefined' && (!!document.querySelector('#simShade.open') || document.body.classList.contains('keyboard-open')); },
      focus: function () { try { var u = global.Telegram && global.Telegram.WebApp && global.Telegram.WebApp.initDataUnsafe && global.Telegram.WebApp.initDataUnsafe.user; return !!JSON.parse(localStorage.getItem('shytphone:simulated-quick-settings:v1:' + ((u && u.id) || 'guest')) || '{}').focus; } catch (_) { return false; } }
    };
    var brain = Brain.create({ frequency: store.get().settings.frequency, state: store.get().runtime.bond, lineProvider: mind.provider, rng: rng });
    var lastBubbleAt = 0, currentApp = '', lastBrowserLeft = 0, hpTimer = 0, musicTimer = 0, randomT = 0, bondT = 0, baseT = 0, started = false, stopFns = [];
    var wasLow = false, lastMusicSay = 0, lastTrackSay = 0, lastAppSay = {};
    var S = function () { return store.get().settings; };
    var pick = function (a) { return a[Math.floor(rng() * a.length)]; };
    var today = function () { return store.dayStr(dateFn()); };

    function quiet() { return store.quiet(dateFn()); }
    function lowEnergy() { return S().animation === 'low' || S().battery || !!store.runtime.lowPower; }
    function active() { return S().enabled && S().reactions; }
    function awake() { return store.get().presence.state === 'awake'; }
    function sourceOn(src) { return S().sources[src] !== false; }
    /** May she volunteer a bubble right now? (not for replies to the user) */
    function speakable() {
      if (!S().bubbles || quiet() || env.focus()) return false;
      return nowFn() - lastBubbleAt >= GAP[S().frequency];
    }

    var sfxCtx = null;
    function sfx(kind) {
      if (!S().sound || quiet() || typeof global.AudioContext === 'undefined' && typeof global.webkitAudioContext === 'undefined') return;
      try {
        sfxCtx = sfxCtx || new (global.AudioContext || global.webkitAudioContext)();
        var notes = { pop: [660], cheer: [523, 659, 784], sad: [330, 262], hello: [587, 740] }[kind] || [600], t0 = sfxCtx.currentTime;
        notes.forEach(function (f, i) {
          var o = sfxCtx.createOscillator(), g = sfxCtx.createGain(); o.type = 'sine'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t0 + i * 0.09); g.gain.exponentialRampToValueAtTime(0.05, t0 + i * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 0.2);
          o.connect(g); g.connect(sfxCtx.destination); o.start(t0 + i * 0.09); o.stop(t0 + i * 0.09 + 0.22);
        });
      } catch (_) {}
    }

    /** Broadcast a reaction. opts: essential (celebrations/reminders the user asked for) bypass the volunteer-bubble gap. */
    function perform(r, o) {
      o = o || {};
      if (!awake() && !o.always) { if (r.say) r.say = null; r.anim = null; r.fx = []; r.mood = null; return false; }
      if (lowEnergy()) { r.fx = (r.fx || []).slice(0, 1); if (r.anim === 'a-dance') r.anim = 'a-hop'; }
      if (r.say) {
        var allowed = o.essential ? (S().bubbles && !quiet() && !env.focus()) : speakable();
        if (!allowed) r.say = null; else { lastBubbleAt = nowFn(); store.addHistory(o.kind || 'rumi', r.say); }
      }
      if (!r.say && !r.mood && !r.anim && !(r.fx && r.fx.length)) return false;
      if (r.sfx) sfx(r.sfx);
      store.perform(r, 'director');
      return true;
    }

    /* ------------------------------------------------------------ music */
    function musicOn(resumed) {
      store.setRuntime('music', true); clearTimeout(hpTimer);
      store.setOverlay('ears', 'headphones'); store.setActivity('music', 'Listening to music 🎧');
      var say = null, t = nowFn();
      if (t - lastMusicSay > 60000 && rng() < 0.75) { say = (!resumed && mind.memoryLine('music')) || mind.line('musicStart'); lastMusicSay = t; }
      perform({ mood: pick(['happy', 'excited']), anim: 'a-hop', fx: ['note', 'note'], say: say, ms: 3200, sfx: 'cheer' }, { kind: 'music' });
      scheduleDance();
    }
    function scheduleDance() {
      clearTimeout(musicTimer);
      if (!store.runtime.music) return;
      musicTimer = setTimeout(function () {
        if (!store.runtime.music) return;
        if (awake() && !quiet() && !lowEnergy() && !env.hidden() && !env.blocked() && !store.runtime.floatingBusy) perform({ mood: 'dancing', anim: 'a-dance', fx: ['note', 'star', 'note'], ms: 4200, stopAnimAfter: 4200 });
        scheduleDance();
      }, 18000 + rng() * 16000);
    }
    function musicOff(ended) {
      store.setRuntime('music', false); clearTimeout(musicTimer);
      store.setActivity('idle', 'Hanging out');
      perform({ mood: 'idle', anim: 'stop', ms: 1 }, { always: false });
      clearTimeout(hpTimer);
      hpTimer = setTimeout(function () { if (!store.runtime.music) store.setOverlay('ears', null); }, ended ? 0 : 25000);
      if (ended) { store.setOverlay('ears', null); if (rng() < 0.5) perform({ mood: 'happy', say: mind.line('musicEnd'), ms: 2200 }, { kind: 'music' }); }
    }

    /* ------------------------------------------------------------- todo */
    function onTodoOpened() {
      if (!S().reminders || quiet()) return;
      var list = todosFn(); if (!list) return;
      var t = nowFn(); if (t - store.get().runtime.taskRemindAt < 15 * 60000) return;
      var next = mind.nextTask(list, today());
      if (!next) { if (list.length && rng() < 0.4) perform({ mood: 'happy', say: mind.line('todoClear'), anim: 'a-hop', ms: 2600 }, { essential: true, kind: 'todo' }); return; }
      store.setRuntimeSaved('taskRemindAt', t);
      var kind = next.group === 'overdue' ? 'todoOverdue' : next.group === 'today' ? 'todoToday' : 'todoReminder';
      perform({ mood: next.group === 'overdue' ? 'sassy' : 'curious', say: mind.line(kind, { t: next.task.title }), anim: 'a-nod', ms: 3600 }, { essential: true, kind: 'todo' });
    }
    function onTodoCompleted() {
      store.setRuntimeSaved('overdueTeases', 0);
      var list = todosFn(), left = list ? mind.pendingTasks(list).length : -1;
      var all = left === 0 && list.length > 0;
      perform({ mood: 'excited', anim: all ? 'a-spin' : 'a-hop2', fx: all ? ['star', 'heart', 'star', 'heart'] : ['star', 'heart'], say: mind.line(all ? 'todoAllDone' : 'todoDone'), ms: 4200, sfx: 'cheer' }, { essential: true, kind: 'todo' });
    }
    function onTodoOverdue(d) {
      if (!S().reminders || quiet()) return;
      var rt = store.get().runtime; if (rt.overdueDay === today()) return; // at most once a day
      store.setRuntimeSaved('overdueDay', today());
      var n = (rt.overdueTeases || 0) + 1; store.setRuntimeSaved('overdueTeases', n);
      var count = Number(d.count) || 1, angry = n >= 3 && count > 1;
      perform({ mood: angry ? 'angry' : 'sassy', anim: angry ? 'a-tantrum' : 'a-tilt-l', fx: angry ? ['anger'] : [],
        say: angry ? mind.line('todoOverdueMany', { c: count }) : mind.line('todoOverdue', { t: d.title || '' }), ms: 3800 }, { essential: true, kind: 'todo' });
    }

    /* ------------------------------------------------------------- apps */
    function onAppOpened(app) {
      var prev = currentApp; currentApp = app;
      store.setActivity(app || 'idle', APP_LABEL[app] || 'Hanging out');
      if (app === 'todo') return;
      var gate = GATE[app]; if (gate && !sourceOn(gate)) return;
      var t = nowFn(), gap = t - (lastAppSay[app] || 0);
      if (app === 'settings' && gap > 120000 && rng() < 0.5) { lastAppSay[app] = t; perform({ mood: 'curious', say: mind.line('settingsCurious'), anim: 'a-tilt-r', ms: 2800 }, { kind: 'app' }); }
      else if (app === 'gallery' && gap > 120000 && rng() < 0.4) { lastAppSay[app] = t; perform({ mood: 'excited', say: mind.line('gallery'), fx: ['star'], ms: 2800 }, { kind: 'app' }); }
      else if (app === 'browser' && t - lastBrowserLeft > 3 * 60000 && lastBrowserLeft && rng() < 0.45) { lastAppSay[app] = t; perform({ mood: 'mischievous', say: mind.line('browser'), ms: 2800 }, { kind: 'app' }); }
      else if ((app === 'music' || app === 'musicV2') && !store.runtime.music && rng() < 0.2) { var m = mind.line('musicBack'); perform({ mood: 'happy', say: m, ms: 2400 }, { kind: 'music' }); }
      if (prev === 'browser' && app !== 'browser') lastBrowserLeft = t;
    }
    function onHome() {
      var prev = currentApp; currentApp = '';
      store.setActivity('idle', 'Hanging out');
      if (prev === 'browser') lastBrowserLeft = nowFn();
      if (prev === 'rumi') perform({ mood: 'happy', anim: 'a-hop', fx: ['heart'], say: mind.line('goodbye'), ms: 2600, wave: true }, { kind: 'moment' });
    }

    /* --------------------------------------------------------- dispatcher */
    function handle(ev) {
      if (!ev || !active()) return;
      var src = ev.source, type = ev.type, d = ev.detail || {};
      if (src === 'app') { if (type === 'opened') onAppOpened(String(d.app || '')); else if (type === 'home') onHome(); return; }
      if (src === 'rumi') {
        if (type === 'studioOpened') perform({ mood: 'curious', say: mind.line('studio'), anim: 'a-tilt-r', ms: 2800 }, { essential: true, kind: 'moment' });
        else if (type === 'memorySaved') perform({ mood: 'blushing', say: mind.line('saved'), anim: 'a-squish', fx: ['heart'], ms: 2800, sfx: 'pop' }, { essential: true, kind: 'memory' });
        return;
      }
      if (src === 'system') { if (type === 'focusChanged') store.setRuntime('focus', !!d.on); if (type === 'batterySaver') { store.setRuntime('lowPower', !!d.on); updateBaseline(); if (d.on) perform({ mood: 'sleepy', say: mind.line('batteryLow'), ms: 3600 }, { kind: 'battery' }); } return; }
      if (!sourceOn(src)) return;
      var key = src + '.' + type;
      switch (key) {
        case 'music.started': musicOn(false); break;
        case 'music.resumed': musicOn(true); break;
        case 'music.paused': musicOff(false); break;
        case 'music.ended': musicOff(true); break;
        case 'music.trackChanged': {
          var t = nowFn(); var say = (t - lastTrackSay > 40000 && rng() < 0.4) ? mind.line('musicTrack') : null; if (say) lastTrackSay = t;
          perform({ mood: 'excited', anim: 'a-hop', fx: ['star', 'note'], say: say, ms: 2600 }, { kind: 'music' }); break;
        }
        case 'todo.opened': onTodoOpened(); break;
        case 'todo.completed': onTodoCompleted(); break;
        case 'todo.overdue': onTodoOverdue(d); break;
        case 'notes.saved': if (rng() < 0.3) perform({ mood: 'happy', say: mind.line('notesSaved'), anim: 'a-nod', ms: 2400 }, { kind: 'app' }); break;
        case 'gallery.viewed': if (rng() < 0.2) perform({ mood: 'excited', fx: ['star'], say: mind.line('gallery'), ms: 2200 }, { kind: 'app' }); break;
        case 'settings.changed': if (rng() < 0.5) perform({ mood: 'curious', say: mind.line('settingsCurious'), anim: 'a-tilt-r', ms: 2600 }, { kind: 'app' }); break;
        case 'battery.status': case 'battery.changed': {
          var low = d.state === 'low'; store.setRuntime('lowPower', low); updateBaseline();
          if (low && !wasLow) perform({ mood: 'sleepy', say: mind.line('batteryLow'), ms: 4200 }, { kind: 'battery' });
          else if (d.state === 'charging' && wasLow) perform({ mood: 'happy', say: mind.line('batteryOk'), fx: ['star'], ms: 2800 }, { kind: 'battery' });
          wasLow = low; break;
        }
        case 'clock.alarm': case 'clock.timerDone': perform({ mood: 'surprised', anim: 'a-jump', fx: ['star'], say: mind.line('alarm'), ms: 3200, sfx: 'hello' }, { essential: true, kind: 'clock' }); break;
        case 'calendar.upcoming': if (d.title) perform({ mood: 'curious', say: mind.line('calendar', { t: d.title }), anim: 'a-nod', ms: 3600 }, { essential: true, kind: 'calendar' }); break;
        case 'download.completed': perform({ mood: 'happy', anim: 'a-hop', say: mind.line('download'), fx: ['star'], ms: 2600 }, { kind: 'download' }); break;
        case 'weather.updated': {
          var c = String(d.condition || '').toLowerCase(), temp = typeof d.tempC === 'number' ? d.tempC : null, k = null;
          if (/rain|storm|drizzle/.test(c)) k = 'weatherRain'; else if (/sun|clear/.test(c)) { k = 'weatherSun'; store.setOverlay('face', 'sunglasses'); } else if (temp !== null && temp <= 8) { k = 'weatherCold'; store.setOverlay('neck', 'scarf'); }
          if (/rain|storm|drizzle/.test(c) || (temp !== null && temp <= 8)) store.setOverlay('neck', 'scarf'); else if (!/sun|clear/.test(c)) { store.setOverlay('neck', null); store.setOverlay('face', null); }
          if (k) perform({ mood: 'happy', say: mind.line(k), ms: 3000 }, { kind: 'weather' }); break;
        }
        case 'game.started': perform({ mood: 'excited', say: mind.line('gameStart'), anim: 'a-hop', ms: 2400 }, { essential: true, kind: 'game' }); break;
        case 'game.won': perform({ mood: 'excited', anim: 'a-spin', fx: ['star', 'heart', 'star'], say: mind.line('gameWin'), ms: 4200, sfx: 'cheer' }, { essential: true, kind: 'game' }); break;
        case 'game.lost': perform({ mood: 'happy', say: mind.line('gameLose'), anim: 'a-nod', ms: 3000 }, { essential: true, kind: 'game' }); break;
      }
    }

    /* ------------------------------------------------ user interactions */
    var LOG = { tap: 'You tapped Rumi', doubleTap: 'You double-tapped Rumi', pet: 'You petted Rumi', hug: 'You gave Rumi a hug', feed: 'You fed Rumi a strawberry', play: 'You played with Rumi', dance: 'You danced with Rumi', talk: 'You chatted with Rumi' };
    function interact(type, origin) {
      var r = brain.interact(type, {});
      if (LOG[type] && type !== 'tap') store.addHistory('you', LOG[type]);
      if (r.say === undefined) r.say = null;
      r.sfx = r.sfx || 'pop'; r.interaction = type;
      store.perform(r, origin || 'home'); sfx('pop');
      persistBond(); return r;
    }
    function persistBond() { clearTimeout(bondT); bondT = setTimeout(function () { store.setBond(brain.serialize()); }, 1500); }

    /* ---------------------------------------------- home / daily / moments */
    function homeOpened() {
      if (!active()) return null;
      var t = nowFn(), lines = [], rt = store.get().runtime, first = rt.lastGreetDay !== today();
      store.setRuntimeSaved('lastVisit', t);
      var line = mind.line(first || rng() < 0.4 ? mind.greetKind(dateFn().getHours()) : 'wave');
      if (first) store.setRuntimeSaved('lastGreetDay', today());
      var result = { mood: quiet() && first ? 'sleepy' : 'happy', anim: rng() < 0.6 ? 'a-hop' : 'a-hop2', say: line, ms: 3800, wave: true, fx: ['heart'], sfx: 'hello' };
      if (store.get().presence.state === 'sleeping') return result;
      store.perform(result, 'home');
      var dates = mind.dateLines(dateFn()); var dk = rt.dateRemindDay !== today() && dates.length;
      if (dk) { store.setRuntimeSaved('dateRemindDay', today()); result.extra = dates[0]; }
      return result;
    }
    function dailyMessage() {
      var d = dateFn(), idx = (d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % DAILY.length;
      var done = store.get().runtime.dailyDone === today();
      return { text: DAILY[idx].text, cta: DAILY[idx].cta, done: done };
    }
    function completeDaily() { store.setRuntimeSaved('dailyDone', today()); store.addHistory('you', 'You finished today’s little challenge'); store.perform({ mood: 'excited', anim: 'a-hop2', fx: ['star', 'heart'], say: mind.line('todoDone'), ms: 3200, sfx: 'cheer' }, 'home'); }

    function updateBaseline() {
      var m = mind.baselineMood({ hour: dateFn().getHours(), quiet: quiet(), lowBattery: !!store.runtime.lowPower, musicPlaying: false, energy: brain.state.energy });
      store.setRuntime('baseline', m === 'happy' ? 'idle' : m);
    }
    function moment() {
      if (!S().enabled || !S().random || !awake() || env.hidden() || env.blocked() || store.runtime.floatingBusy || quiet()) return;
      var r;
      if (rng() < 0.28 && speakable()) {
        var h = dateFn().getHours(), kind = rng() < 0.5 ? 'supportive' : 'thought', say = (kind === 'supportive' && mind.memoryLine('supportive')) || mind.line(kind);
        r = { mood: kind === 'thought' ? 'thinking' : 'happy', say: say, anim: kind === 'thought' ? 'a-tilt-r' : 'a-hop', fx: kind === 'thought' ? [] : ['heart'], ms: 3600, thought: kind === 'thought' };
      } else {
        r = brain.randomTick({ inactiveMs: 0 });
        if (r && r.say && !speakable()) r.say = null;
        if (r && r.say) { lastBubbleAt = nowFn(); store.addHistory('rumi', r.say); }
      }
      if (r) store.perform(r, 'director');
    }
    function armRandom() {
      clearTimeout(randomT);
      randomT = setTimeout(function () { try { moment(); } catch (_) {} armRandom(); }, brain.nextDelay() * (lowEnergy() ? 2 : 1));
    }

    function start() {
      if (started) return; started = true;
      stopFns.push(bus.subscribe('*', handle));
      stopFns.push(store.subscribe(function (section, meta) {
        if (section === 'settings' || section === 'all') { brain.setFrequency(S().frequency); updateBaseline(); if (!S().enabled || !S().reactions) { musicOff(true); } }
      }));
      updateBaseline(); baseT = setInterval(updateBaseline, 60000); armRandom();
    }
    function stop() { started = false; stopFns.forEach(function (f) { f(); }); stopFns = []; [hpTimer, musicTimer, randomT, bondT].forEach(clearTimeout); clearInterval(baseT); }

    return { start: start, stop: stop, handle: handle, interact: interact, homeOpened: homeOpened, dailyMessage: dailyMessage, completeDaily: completeDaily, moment: moment,
      brain: brain, perform: perform, quiet: quiet, speakable: speakable, updateBaseline: updateBaseline, DAILY: DAILY };
  }

  global.ShytphoneRumiDirector = { create: create, DAILY: DAILY };

  function boot() {
    if (global.ShytphoneRumiRuntime || !global.ShytphoneRumi || !global.ShytphoneActivity || !global.ShytphoneRumiMind || !global.ShytCompanionBrain) return;
    var mind = global.ShytphoneRumiMind.create({ store: global.ShytphoneRumi });
    var dir = create({ store: global.ShytphoneRumi, mind: mind, bus: global.ShytphoneActivity, Brain: global.ShytCompanionBrain });
    global.ShytphoneRumiRuntime = { director: dir, mind: mind, brain: dir.brain };
    dir.start();
    global.ShytphoneActivity.watchBattery();
  }
  global.ShytphoneRumiDirector.boot = boot;
  boot();
})(typeof window !== 'undefined' ? window : globalThis);
