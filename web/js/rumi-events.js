/* Shytphone activity bus.
 *
 * ONE centralised event bus. Apps publish what happened; Rumi (and anything
 * else) subscribes. Nothing here knows about Rumi.
 *
 *   ShytphoneActivity.publish('music', 'started', { title })   // source, type, detail
 *   ShytphoneActivity.subscribe('music.*', fn)                  // 'music.started' | 'music.*' | '*'
 *
 * Event details are shallow-copied and limited to short primitives. Publishing
 * never throws, and a failing subscriber can never break the publishing app.
 * Apps that do not exist yet can publish later with no code change on the
 * Rumi side (see docs/rumi.md for the event catalogue).
 */
(function (global) {
  'use strict';
  if (global.ShytphoneActivity) return;
  var subs = [], log = [], sources = {}, seq = 0;
  var MAX_LOG = 40;

  function clean(detail) {
    var out = {};
    if (!detail || typeof detail !== 'object') return out;
    Object.keys(detail).slice(0, 12).forEach(function (k) {
      var v = detail[k];
      if (typeof v === 'string') out[k] = v.slice(0, 120);
      else if (typeof v === 'number' && isFinite(v)) out[k] = v;
      else if (typeof v === 'boolean') out[k] = v;
    });
    return out;
  }
  function match(pattern, name, source) {
    return pattern === '*' || pattern === name || (pattern.slice(-2) === '.*' && pattern.slice(0, -2) === source);
  }
  function publish(source, type, detail) {
    if (typeof source !== 'string' || typeof type !== 'string' || !source || !type) return null;
    var ev = { id: ++seq, source: source, type: type, name: source + '.' + type, detail: clean(detail), at: Date.now() };
    log.unshift(ev); if (log.length > MAX_LOG) log.pop();
    var s = sources[source] || (sources[source] = { source: source, count: 0, last: 0, lastType: '' });
    s.count++; s.last = ev.at; s.lastType = type;
    subs.slice().forEach(function (sub) {
      if (!match(sub.pattern, ev.name, source)) return;
      try { sub.fn(ev); } catch (e) { if (global.console) console.warn('activity subscriber failed', e); }
    });
    try { global.dispatchEvent && global.dispatchEvent(new global.CustomEvent('shytphone:activity', { detail: ev })); } catch (_) {}
    return ev;
  }
  function subscribe(pattern, fn) {
    if (typeof fn !== 'function') return function () {};
    var sub = { pattern: String(pattern || '*'), fn: fn };
    subs.push(sub);
    return function () { var i = subs.indexOf(sub); if (i >= 0) subs.splice(i, 1); };
  }
  /** Declare that an app publishes events (shown in Rumi's Activities screen). */
  function register(source, info) {
    var s = sources[source] || (sources[source] = { source: source, count: 0, last: 0, lastType: '' });
    s.label = (info && info.label) || source; s.live = !(info && info.live === false);
    return s;
  }

  /**
   * Turns an <audio> element into music.* events, once, for every player.
   *   started       playback began (from stopped)
   *   resumed       playback continued after a pause
   *   paused        user paused (not a track ending)
   *   trackChanged  a different track began while music was active
   *   ended         playback ran out (nothing started within 1.6s of a track end)
   */
  function watchAudio(audio, getInfo, source) {
    if (!audio || audio.__rumiWatched) return; audio.__rumiWatched = true;
    source = source || 'music';
    var lastTitle = '', active = false, endTimer = 0, hadTrack = false;
    var info = function () { try { return getInfo ? getInfo() || {} : {}; } catch (_) { return {}; } };
    audio.addEventListener('playing', function () {
      clearTimeout(endTimer);
      var i = info(), title = String(i.title || '');
      if (!active) { publish(source, hadTrack && title === lastTitle ? 'resumed' : 'started', { player: i.player || '' }); }
      else if (title !== lastTitle) publish(source, 'trackChanged', { player: i.player || '' });
      active = true; hadTrack = true; lastTitle = title;
    });
    audio.addEventListener('pause', function () {
      if (audio.ended) return;
      clearTimeout(endTimer);
      // wait a beat: a pause immediately followed by play is a track switch
      endTimer = setTimeout(function () { if (audio.paused && active) { active = false; publish(source, 'paused', {}); } }, 350);
    });
    audio.addEventListener('ended', function () {
      clearTimeout(endTimer);
      endTimer = setTimeout(function () { if (audio.paused && active) { active = false; hadTrack = false; lastTitle = ''; publish(source, 'ended', {}); } }, 1600);
    });
  }

  /** Real battery data where the platform exposes it (Battery Status API). */
  function watchBattery() {
    if (!global.navigator || typeof global.navigator.getBattery !== 'function') return false;
    register('battery', { label: 'Battery', live: true });
    global.navigator.getBattery().then(function (b) {
      var state = '';
      function read(first) {
        var low = !b.charging && b.level <= 0.15, st = b.charging ? 'charging' : low ? 'low' : 'ok';
        if (st !== state) { state = st; publish('battery', first ? 'status' : 'changed', { level: Math.round(b.level * 100), charging: !!b.charging, state: st }); }
      }
      ['levelchange', 'chargingchange'].forEach(function (n) { b.addEventListener(n, function () { read(false); }); });
      read(true);
    }).catch(function () {});
    return true;
  }

  if (global.addEventListener) {
    global.addEventListener('shytphone:notification-added', function () { publish('system', 'notification', {}); });
  }
  register('music', { label: 'Music' }); register('todo', { label: 'To-Do' }); register('app', { label: 'App launcher' });

  global.ShytphoneActivity = {
    publish: publish, subscribe: subscribe, register: register, watchAudio: watchAudio, watchBattery: watchBattery,
    recent: function (n) { return log.slice(0, n || MAX_LOG).map(function (e) { return { id: e.id, source: e.source, type: e.type, at: e.at }; }); },
    sources: function () { return Object.keys(sources).map(function (k) { return Object.assign({}, sources[k]); }); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
