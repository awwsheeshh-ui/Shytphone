/* Rumi's shared state manager — the ONE source of truth.
 *
 * Holds identity, personality, appearance, settings, memories, presence
 * (awake / sleeping / hidden), history and live runtime state (mood, activity,
 * transient accessories). Rumi's Home and the floating companion are both just
 * views of this store, so changes made in one show up in the other at once.
 *
 * Persistence: one localStorage key per Telegram account (same scoping rule as
 * the rest of Shytphone: shytphone:user:<id>: / shytphone:guest:). Everything
 * stays on this device. Memories are never published to other apps and are
 * not part of Shytphone's cloud preference sync.
 */
(function (global) {
  'use strict';

  var KEY = 'shytphone-rumi-v1';
  var LEGACY_KEY = 'shytphone-companion-v2';
  var TRAITS = ['sweet', 'playful', 'cheerful', 'dramatic', 'teasing', 'calm'];
  var STYLES = ['cutesy', 'natural', 'calm'];
  var FREQS = ['calm', 'normal', 'chatty'];
  var INTENSITY = ['low', 'normal', 'high'];
  var CATEGORIES = [
    { id: 'about', label: 'About me', emoji: '🙂', hint: 'Things Rumi should know about you' },
    { id: 'preferences', label: 'Preferences', emoji: '💗', hint: 'How you like things' },
    { id: 'favorites', label: 'Favorite music & activities', emoji: '🎧', hint: 'Music, hobbies, things you love' },
    { id: 'dates', label: 'Important dates', emoji: '📅', hint: 'Birthdays, deadlines, events' },
    { id: 'notes', label: 'Personal notes', emoji: '📝', hint: 'Anything you ask her to remember' },
    { id: 'goals', label: 'Goals & projects', emoji: '🎯', hint: 'Ongoing things you are working on' }
  ];
  var SOURCES = ['music', 'todo', 'notes', 'gallery', 'browser', 'settings', 'battery', 'clock', 'calendar', 'weather', 'download', 'game'];
  var SCENES = [
    { id: 'blossom', label: 'Blossom room', a: '#ffe3ee', b: '#ffc4d8', c: '#f6a6c4', dark: '#3a2233', deco: 'petals' },
    { id: 'night', label: 'Starry night', a: '#2a2750', b: '#1a1838', c: '#0f0e26', dark: '#0f0e26', deco: 'stars' },
    { id: 'meadow', label: 'Sunny meadow', a: '#d9f4ff', b: '#c7f0cf', c: '#9edba9', dark: '#1f3a2e', deco: 'clouds' },
    { id: 'peach', label: 'Peach sunset', a: '#ffe0c2', b: '#ffb8a1', c: '#f68f9f', dark: '#40232b', deco: 'glow' },
    { id: 'lavender', label: 'Lavender dream', a: '#ece4ff', b: '#d2c4fb', c: '#b4a3ee', dark: '#2a2347', deco: 'bubbles' },
    { id: 'mint', label: 'Mint café', a: '#e1fbf1', b: '#bdeedd', c: '#8fdcc4', dark: '#173a35', deco: 'bubbles' }
  ];

  function defaults() {
    return {
      v: 1,
      identity: { name: 'Rumi', userName: '', nickname: '', address: '' },
      personality: { trait: 'sweet', style: 'cutesy', emoji: true },
      appearance: {
        colors: { primary: '#ffdce2', secondary: '#f49bb4', accent: '#f26d8b', eyes: '#4a2a24' },
        items: { head: 'none', face: 'none', neck: 'none', outfit: 'none', ears: 'none', bow: 'classic' },
        scene: 'blossom'
      },
      settings: {
        enabled: true, floating: true, reactions: true, random: true, bubbles: true, reminders: true,
        frequency: 'normal', animation: 'normal', sound: false, battery: false,
        quiet: { on: false, from: '22:00', to: '07:00' },
        sources: SOURCES.reduce(function (o, s) { o[s] = true; return o; }, {})
      },
      presence: { state: 'awake', since: 0 },
      memoryCategories: CATEGORIES.reduce(function (o, c) { o[c.id] = true; return o; }, {}),
      memories: [],
      history: [],
      runtime: { bond: null, lastVisit: 0, lastGreetDay: '', overdueDay: '', overdueTeases: 0, taskRemindAt: 0, gameBest: 0, dateRemindDay: '', dailyDone: '', dailyCheckin: null }
    };
  }

  var HEX = /^#[0-9a-f]{6}$/i, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  var str = function (v, max, d) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : (d || ''); };
  var bool = function (v, d) { return typeof v === 'boolean' ? v : d; };
  var oneOf = function (v, list, d) { return list.indexOf(v) >= 0 ? v : d; };
  var id = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  var dayStr = function (d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function sanitizeMemory(m, now) {
    if (!m || typeof m !== 'object') return null;
    var text = str(m.text, 280); if (!text) return null;
    var cat = CATEGORIES.some(function (c) { return c.id === m.category; }) ? m.category : 'notes';
    var out = { id: str(m.id, 40) || id(), category: cat, text: text, created: Number(m.created) || now, updated: Number(m.updated) || now };
    if (/^\d{4}-\d{2}-\d{2}$/.test(m.date || '')) { out.date = m.date; out.yearly = m.yearly === true; }
    return out;
  }

  /** Merge untrusted saved data onto the defaults, keeping only valid values. */
  function sanitize(raw, now) {
    now = now || Date.now();
    var d = defaults(); if (!raw || typeof raw !== 'object') return d;
    var i = raw.identity || {}, p = raw.personality || {}, a = raw.appearance || {}, s = raw.settings || {}, r = raw.runtime || {};
    d.identity.name = str(i.name, 24) || 'Rumi'; d.identity.userName = str(i.userName, 32); d.identity.nickname = str(i.nickname, 32); d.identity.address = str(i.address, 32);
    d.personality.trait = oneOf(p.trait, TRAITS, 'sweet'); d.personality.style = oneOf(p.style, STYLES, 'cutesy'); d.personality.emoji = bool(p.emoji, true);
    ['primary', 'secondary', 'accent', 'eyes'].forEach(function (k) { if (a.colors && HEX.test(a.colors[k] || '')) d.appearance.colors[k] = a.colors[k].toLowerCase(); });
    Object.keys(d.appearance.items).forEach(function (k) { var v = a.items && a.items[k]; if (typeof v === 'string' && /^[a-zA-Z0-9-]{1,24}$/.test(v)) d.appearance.items[k] = v; });
    d.appearance.scene = SCENES.some(function (x) { return x.id === a.scene; }) ? a.scene : 'blossom';
    ['enabled', 'floating', 'reactions', 'random', 'bubbles', 'reminders', 'sound', 'battery'].forEach(function (k) { d.settings[k] = bool(s[k], d.settings[k]); });
    d.settings.frequency = oneOf(s.frequency, FREQS, 'normal'); d.settings.animation = oneOf(s.animation, INTENSITY, 'normal');
    if (s.quiet) { d.settings.quiet.on = bool(s.quiet.on, false); if (TIME.test(s.quiet.from || '')) d.settings.quiet.from = s.quiet.from; if (TIME.test(s.quiet.to || '')) d.settings.quiet.to = s.quiet.to; }
    SOURCES.forEach(function (k) { if (s.sources) d.settings.sources[k] = bool(s.sources[k], true); });
    d.presence.state = oneOf(raw.presence && raw.presence.state, ['awake', 'sleeping', 'hidden'], 'awake'); d.presence.since = Number(raw.presence && raw.presence.since) || 0;
    CATEGORIES.forEach(function (c) { if (raw.memoryCategories) d.memoryCategories[c.id] = bool(raw.memoryCategories[c.id], true); });
    d.memories = (Array.isArray(raw.memories) ? raw.memories : []).slice(0, 500).map(function (m) { return sanitizeMemory(m, now); }).filter(Boolean);
    d.history = (Array.isArray(raw.history) ? raw.history : []).slice(0, 30).map(function (h) { return h && typeof h === 'object' && str(h.text, 140) ? { t: Number(h.t) || now, kind: str(h.kind, 16) || 'moment', text: str(h.text, 140) } : null; }).filter(Boolean);
    if (r.bond && typeof r.bond === 'object') d.runtime.bond = { affection: Number(r.bond.affection), energy: Number(r.bond.energy), lastInteraction: Number(r.bond.lastInteraction) };
    ['lastVisit', 'taskRemindAt', 'gameBest', 'overdueTeases'].forEach(function (k) { d.runtime[k] = Math.max(0, Number(r[k]) || 0); });
    ['lastGreetDay', 'overdueDay', 'dateRemindDay', 'dailyDone'].forEach(function (k) { d.runtime[k] = /^\d{4}-\d{2}-\d{2}$/.test(r[k] || '') ? r[k] : ''; });
    if (r.dailyCheckin && typeof r.dailyCheckin === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(r.dailyCheckin.day || '') && ['great', 'okay', 'tired', 'stressed', 'low'].indexOf(r.dailyCheckin.mood) >= 0) {
      d.runtime.dailyCheckin = { day: r.dailyCheckin.day, mood: r.dailyCheckin.mood, note: str(r.dailyCheckin.note, 500), at: Math.max(0, Number(r.dailyCheckin.at) || now) };
    }
    return d;
  }

  function minutes(t) { var p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  /** Quiet hours may wrap past midnight (22:00 → 07:00). */
  function inQuietHours(settings, date) {
    var q = settings && settings.quiet; if (!q || !q.on) return false;
    date = date || new Date(); var n = date.getHours() * 60 + date.getMinutes(), a = minutes(q.from), b = minutes(q.to);
    if (a === b) return false;
    return a < b ? (n >= a && n < b) : (n >= a || n < b);
  }

  function create(opts) {
    opts = opts || {};
    var storage = opts.storage || null, scope = opts.scope || 'shytphone:guest:', now = opts.now || Date.now;
    var fullKey = scope + KEY, data, saveT = 0;
    var listeners = [], performers = [];
    var runtime = { mood: { expr: 'idle', until: 0 }, activity: { kind: 'idle', label: 'Hanging out' }, overlay: {}, music: false, floatingBusy: false, lastSaved: 0, bubble: null };

    function read(k) { try { return storage ? JSON.parse(storage.getItem(k) || 'null') : null; } catch (_) { return null; } }
    function load() {
      var saved = read(fullKey);
      if (saved) return sanitize(saved, now());
      var d = defaults(), old = read(scope + LEGACY_KEY) || read(LEGACY_KEY);
      if (old && typeof old === 'object') { // one-time migration from the first floating companion
        var o = old.opts || {};
        if (typeof o.enabled === 'boolean') d.settings.floating = o.enabled;
        if (typeof o.random === 'boolean') d.settings.random = o.random;
        if (typeof o.bubbles === 'boolean') d.settings.bubbles = o.bubbles;
        if (FREQS.indexOf(o.frequency) >= 0) d.settings.frequency = o.frequency;
        if (old.sleeping === true) d.presence = { state: 'sleeping', since: Number(old.sleepAt) || 0 };
        else if (old.peeking === true) d.presence = { state: 'hidden', since: 0 };
        if (old.brain && typeof old.brain === 'object') d.runtime.bond = { affection: Number(old.brain.affection), energy: Number(old.brain.energy), lastInteraction: Number(old.brain.lastInteraction) };
      }
      return sanitize(d, now());
    }
    data = load();

    function persist() { clearTimeout(saveT); saveT = 0; if (!storage) return; try { storage.setItem(fullKey, JSON.stringify(data)); } catch (_) {} }
    function schedule() { if (!saveT) saveT = setTimeout(persist, 250); }
    function emit(section, meta) {
      listeners.slice().forEach(function (fn) { try { fn(section, meta || {}); } catch (e) { if (global.console) console.warn('rumi listener failed', e); } });
    }
    function change(section, meta) { data = sanitize(data, now()); schedule(); emit(section, meta); }

    var api = {
      KEY: fullKey, TRAITS: TRAITS, STYLES: STYLES, FREQS: FREQS, INTENSITY: INTENSITY, CATEGORIES: CATEGORIES, SOURCES: SOURCES, SCENES: SCENES,
      defaults: defaults, sanitize: sanitize, inQuietHours: inQuietHours, dayStr: dayStr,
      get: function () { return data; },
      runtime: runtime,
      subscribe: function (fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
      onPerform: function (fn) { performers.push(fn); return function () { var i = performers.indexOf(fn); if (i >= 0) performers.splice(i, 1); }; },
      /** Broadcast a reaction { mood, say, anim, fx, ms, ... } to every view. origin lets a view skip its own. */
      perform: function (r, origin) {
        if (!r) return;
        if (r.mood) { runtime.mood = { expr: r.mood, until: r.ms ? now() + r.ms : 0 }; }
        performers.slice().forEach(function (fn) { try { fn(r, origin || 'director'); } catch (e) { if (global.console) console.warn('rumi view failed', e); } });
      },
      patch: function (section, values) {
        if (!data[section] || typeof values !== 'object') return;
        Object.keys(values).forEach(function (k) {
          var cur = data[section][k], v = values[k];
          if (cur && typeof cur === 'object' && !Array.isArray(cur) && v && typeof v === 'object') Object.assign(cur, v); else data[section][k] = v;
        });
        change(section);
      },
      setSetting: function (k, v) { data.settings[k] = v; change('settings', { key: k }); },
      setSource: function (k, v) { data.settings.sources[k] = !!v; change('settings', { key: 'sources' }); },
      setColor: function (k, v) { data.appearance.colors[k] = v; change('appearance'); },
      setItem: function (cat, itemId) { data.appearance.items[cat] = itemId; change('appearance'); },
      setScene: function (s) { data.appearance.scene = s; change('appearance'); },
      resetAppearance: function () { data.appearance = defaults().appearance; change('appearance', { reset: true }); },
      replaceAppearance: function (a) { data.appearance = a; change('appearance'); },
      look: function () { return { colors: data.appearance.colors, items: data.appearance.items, overlay: runtime.overlay }; },
      setOverlay: function (cat, itemId) { if (runtime.overlay[cat] === itemId) return; if (!itemId) delete runtime.overlay[cat]; else runtime.overlay[cat] = itemId; emit('overlay'); },
      setRuntime: function (k, v) { if (runtime[k] === v) return; runtime[k] = v; emit('runtime', { key: k }); },
      setActivity: function (kind, label) { runtime.activity = { kind: kind, label: label }; emit('runtime', { key: 'activity' }); },
      setPresence: function (state, origin) {
        if (['awake', 'sleeping', 'hidden'].indexOf(state) < 0 || data.presence.state === state) return;
        data.presence = { state: state, since: now() }; change('presence', { origin: origin || '' });
      },
      setBond: function (b) { data.runtime.bond = b; schedule(); },
      setRuntimeSaved: function (k, v) { data.runtime[k] = v; schedule(); },
      displayName: function () { return data.identity.name || 'Rumi'; },
      /** How she addresses you: explicit form > nickname > name. */
      addressee: function () { var i = data.identity; return i.address || i.nickname || i.userName || ''; },
      quiet: function (date) { return inQuietHours(data.settings, date); },

      /* ---------------------------------------------------------- history */
      addHistory: function (kind, text) {
        text = str(text, 140); if (!text) return;
        data.history.unshift({ t: now(), kind: kind, text: text }); data.history = data.history.slice(0, 30); change('history');
      },
      clearHistory: function () { data.history = []; change('history'); },

      /* --------------------------------------------------------- memories */
      memories: {
        list: function (opts2) {
          var all = data.memories.slice().sort(function (a, b) { return b.updated - a.updated; });
          return opts2 && opts2.usable ? all.filter(function (m) { return data.memoryCategories[m.category] !== false; }) : all;
        },
        add: function (m) {
          var clean = sanitizeMemory({ id: id(), category: m.category, text: m.text, date: m.date, yearly: m.yearly }, now());
          if (!clean) return null;
          data.memories.unshift(clean); runtime.lastSaved = now(); change('memories', { saved: clean.id }); return clean;
        },
        update: function (mid, m) {
          var i = data.memories.findIndex(function (x) { return x.id === mid; }); if (i < 0) return null;
          var clean = sanitizeMemory(Object.assign({}, data.memories[i], m, { id: mid, updated: now() }), now()); if (!clean) return null;
          if (!m.date) { delete clean.date; delete clean.yearly; }
          data.memories[i] = clean; runtime.lastSaved = now(); change('memories', { saved: mid }); return clean;
        },
        remove: function (mid) { data.memories = data.memories.filter(function (x) { return x.id !== mid; }); change('memories'); },
        clear: function () { data.memories = []; change('memories'); },
        setCategory: function (cat, on) { if (cat in data.memoryCategories) { data.memoryCategories[cat] = !!on; change('memories'); } },
        enabled: function (cat) { return data.memoryCategories[cat] !== false; },
        export: function () {
          return JSON.stringify({ app: 'shytphone-rumi-memories', version: 1, exportedAt: new Date(now()).toISOString(),
            identity: { userName: data.identity.userName, nickname: data.identity.nickname, address: data.identity.address },
            categories: data.memoryCategories, memories: data.memories }, null, 2);
        },
        /** Validates a file produced by export(); returns { added, skipped } or throws. */
        import: function (text) {
          var j; try { j = JSON.parse(text); } catch (_) { throw new Error('That file is not valid JSON.'); }
          if (!j || j.app !== 'shytphone-rumi-memories' || !Array.isArray(j.memories)) throw new Error('That is not a Rumi memory export.');
          var added = 0, skipped = 0;
          j.memories.slice(0, 500).forEach(function (m) {
            var clean = sanitizeMemory(Object.assign({}, m, { id: id() }), now());
            if (!clean) { skipped++; return; }
            if (data.memories.some(function (x) { return x.category === clean.category && x.text === clean.text; })) { skipped++; return; }
            data.memories.push(clean); added++;
          });
          if (j.identity && typeof j.identity === 'object') ['userName', 'nickname', 'address'].forEach(function (k) { if (!data.identity[k] && typeof j.identity[k] === 'string') data.identity[k] = str(j.identity[k], 32); });
          data.memories = data.memories.slice(0, 500); runtime.lastSaved = now(); change('memories'); change('identity');
          return { added: added, skipped: skipped };
        }
      },
      flush: persist,
      reload: function () { data = load(); emit('all'); },
      resetAll: function () { var keep = data.runtime.gameBest; data = defaults(); data.runtime.gameBest = keep; change('all'); }
    };

    if (global.addEventListener && opts.listenStorage) {
      global.addEventListener('storage', function (e) { if (e.key === fullKey) { data = load(); emit('all', { external: true }); } });
    }
    if (global.addEventListener && opts.flushOnHide) {
      global.addEventListener('pagehide', persist);
      document.addEventListener('visibilitychange', function () { if (document.hidden) persist(); });
    }
    return api;
  }

  function createDefault() {
    if (typeof localStorage === 'undefined') return null;
    var uid = Number(global.Telegram && global.Telegram.WebApp && global.Telegram.WebApp.initDataUnsafe && global.Telegram.WebApp.initDataUnsafe.user && global.Telegram.WebApp.initDataUnsafe.user.id) || 0;
    return create({ storage: localStorage, scope: uid > 0 ? 'shytphone:user:' + uid + ':' : 'shytphone:guest:', listenStorage: true, flushOnHide: true });
  }

  global.ShytphoneRumiStore = { create: create, sanitize: sanitize, defaults: defaults, inQuietHours: inQuietHours, CATEGORIES: CATEGORIES, SCENES: SCENES, KEY: KEY };
  if (!global.ShytphoneRumi) { var inst = createDefault(); if (inst) global.ShytphoneRumi = inst; }
})(typeof window !== 'undefined' ? window : globalThis);
