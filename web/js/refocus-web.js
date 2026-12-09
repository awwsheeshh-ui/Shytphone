/* Re-Focus · "Focus Guard" for the Telegram Mini App.
 *
 * On Android, Re-Focus blocks other apps through an Accessibility service and
 * reads screen time from UsageStats. A Mini App is a sandboxed web page: it
 * cannot see or block other Android apps, and no permission can change that.
 * So instead of faking it, this module implements the same `Refocus` plugin
 * contract the UI already speaks (getStatus / getApps / getUsage / setConfig /
 * launchApp) with the things a Mini App *can* do:
 *
 *   1. Guard the apps that live inside Shytphone (Browser, Music, Gallery, ...).
 *      While a focus session or an active schedule says an app is blocked, or a
 *      daily limit is spent, opening it shows a "Focus Guard" card instead.
 *   2. Track real time spent in each Shytphone app (for Stats and limits).
 *   3. Notice when you leave the Mini App during a session (Telegram's
 *      `deactivated` event / page visibility) and tell you how long you were
 *      away when you return.
 *   4. Ask Telegram to confirm before closing the Mini App during a strict
 *      session (`enableClosingConfirmation`).
 *
 * Apps are exposed to the UI with the pseudo package id `shytphone.<route>`.
 * Android-only switches (Shorts, websites, uninstall protection, ...) are
 * accepted and stored but have nothing to enforce, and the UI says so.
 */
(() => {
  'use strict';
  const tg = window.Telegram?.WebApp;
  const uid = Number(tg?.initDataUnsafe?.user?.id) || 0;
  const scope = uid > 0 ? 'shytphone:user:' + uid + ':' : 'shytphone:guest:';
  const KEY = scope + 'shytphone-refocus-web-v1';
  const MIN = 60000, DAY = 86400000;
  const PREFIX = 'shytphone.';
  const EXCLUDED = new Set(['refocus', 'appstore', 'settings']);
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
  let store = read(); // { usage: {dayStart: {pkg: ms}}, away: [{t, ms}] }
  store.usage = store.usage && typeof store.usage === 'object' ? store.usage : {};
  store.away = Array.isArray(store.away) ? store.away.slice(-50) : [];
  const persist = () => {
    const cutoff = startOfDay(Date.now()) - 45 * DAY;
    Object.keys(store.usage).forEach(k => { if (Number(k) < cutoff) delete store.usage[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (_) {}
  };
  function startOfDay(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }

  let config = { session: { active: false }, schedules: [], limits: [] };
  let foreground = null; // { route, since }
  const emergency = {}; // pkg -> uses today (in memory + persisted via config.limits[].emergency)

  // ---- usage tracking ------------------------------------------------------
  function addUsage(route, from, to) {
    if (!route || to <= from) return;
    // split across midnight
    let a = from;
    while (a < to) {
      const day = startOfDay(a), end = Math.min(to, day + DAY);
      const bucket = store.usage[day] || (store.usage[day] = {});
      bucket[PREFIX + route] = (bucket[PREFIX + route] || 0) + (end - a);
      a = end;
    }
  }
  function flush(now = Date.now()) {
    if (foreground) { addUsage(foreground.route, foreground.since, now); foreground.since = now; persist(); }
  }
  function setForeground(route) {
    const now = Date.now();
    flush(now);
    foreground = route ? { route, since: now } : null;
  }

  // ---- what is blocked right now ------------------------------------------
  function scheduleBlocking(s, ts) {
    if (!s || !s.enabled || ts < (s.pausedUntil || 0) || ts < (s.breakUntil || 0) || s.from === s.to) return false;
    const d = new Date(ts), mod = d.getHours() * 60 + d.getMinutes();
    const iso = ((d.getDay() + 6) % 7) + 1, prev = iso === 1 ? 7 : iso - 1, days = s.days || [];
    if (s.from < s.to) return days.includes(iso) && mod >= s.from && mod < s.to;
    return mod >= s.from ? days.includes(iso) : (mod < s.to && days.includes(prev));
  }
  function blockedReason(pkg, now = Date.now()) {
    const ses = config.session;
    if (ses?.active && !(ses.breakUntil > now) && (ses.blocked || []).includes(pkg)) {
      return { kind: 'session', until: ses.endsAt || 0, strict: !!ses.strict };
    }
    for (const s of config.schedules || []) {
      if (scheduleBlocking(s, now) && (s.blocked || []).includes(pkg)) return { kind: 'schedule', name: s.name, strict: !!s.strict };
    }
    const limit = (config.limits || []).find(l => l.pkg === pkg);
    if (limit) {
      const spent = (store.usage[startOfDay(now)] || {})[pkg] || 0;
      const live = foreground && PREFIX + foreground.route === pkg ? now - foreground.since : 0;
      if (spent + live >= limit.limitMs) return { kind: 'limit', limitMs: limit.limitMs, emergency: limit.emergency || 0, strict: !!limit.strict };
    }
    return null;
  }

  // ---- guard overlay -------------------------------------------------------
  let overlay = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function clock(ts) { return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  function showGuard(route, title, why) {
    hideGuard();
    overlay = document.createElement('div');
    overlay.className = 'rf-guard';
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-label', 'Focus Guard');
    const detail = why.kind === 'session' ? 'A focus session is running' + (why.until ? ' until ' + clock(why.until) : '') + '.'
      : why.kind === 'schedule' ? 'Your schedule “' + esc(why.name || 'Focus') + '” is blocking it right now.'
      : 'You reached today’s limit for this app.';
    overlay.innerHTML = '<div class="rf-guard-card"><div class="rf-guard-mark">⏳</div><h3>' + esc(title) + ' is blocked</h3><p>' + detail + '</p>' +
      '<button type="button" data-g="focus">Back to Re-Focus</button>' +
      (why.kind === 'limit' && !why.strict ? '<button type="button" class="ghost" data-g="allow">Allow 5 more minutes</button>' : '') +
      '<button type="button" class="ghost" data-g="close">OK</button></div>';
    overlay.addEventListener('click', e => {
      const act = e.target?.dataset?.g;
      if (!act) return;
      if (act === 'allow') { grace[PREFIX + route] = Date.now() + 5 * MIN; hideGuard(); window.ShytphoneOpenApp?.(route); return; }
      hideGuard();
      if (act === 'focus') window.ShytphoneOpenApp?.('refocus');
    });
    document.body.appendChild(overlay);
    try { tg?.HapticFeedback?.notificationOccurred?.('warning'); } catch (_) {}
  }
  function hideGuard() { overlay?.remove(); overlay = null; }
  const grace = {}; // pkg -> until (ms): the "5 more minutes" button on soft limits

  /** Called by app.js before any app opens. Return false to stop it. */
  function check(route) {
    if (!route || EXCLUDED.has(route)) return true;
    const pkg = PREFIX + route, now = Date.now();
    if (grace[pkg] > now) return true;
    const why = blockedReason(pkg, now);
    if (!why) return true;
    const info = window.ShytphoneLauncher?.apps?.().find(a => a.route === route);
    showGuard(route, info?.title || route, why);
    return false;
  }

  // Keep the foreground app honest: if a schedule starts while one is open, close it.
  setInterval(() => {
    if (!foreground) return;
    flush();
    if (!EXCLUDED.has(foreground.route) && !(grace[PREFIX + foreground.route] > Date.now()) && blockedReason(PREFIX + foreground.route)) {
      const route = foreground.route;
      window.ShytphoneCloseApp?.();
      if (!window.ShytphoneCloseApp) document.getElementById('navHome')?.click();
      const info = window.ShytphoneLauncher?.apps?.().find(a => a.route === route);
      showGuard(route, info?.title || route, blockedReason(PREFIX + route) || { kind: 'session' });
    }
  }, 15000);

  // ---- leave detection + closing confirmation ------------------------------
  let leftAt = 0;
  const sessionRunning = () => !!(config.session?.active && !(config.session.breakUntil > Date.now()));
  function onLeave() { if (sessionRunning() && !leftAt) leftAt = Date.now(); flush(); }
  function onReturn() {
    if (!leftAt) return;
    const ms = Date.now() - leftAt; leftAt = 0;
    if (ms < 8000 || !sessionRunning()) return;
    store.away.push({ t: Date.now(), ms }); persist();
    const mins = Math.max(1, Math.round(ms / MIN));
    const text = 'You were away for about ' + mins + ' min during your focus session.';
    try { tg?.HapticFeedback?.notificationOccurred?.('error'); } catch (_) {}
    if (tg?.showAlert) { try { tg.showAlert(text); return; } catch (_) {} }
    const toast = document.createElement('div'); toast.className = 'rf-guard-toast'; toast.textContent = text;
    document.body.appendChild(toast); setTimeout(() => toast.remove(), 4000);
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' ? onLeave() : onReturn());
  try { tg?.onEvent?.('deactivated', onLeave); tg?.onEvent?.('activated', onReturn); } catch (_) {}

  function syncClosingConfirmation() {
    try {
      if (config.session?.active && config.session.strict) tg?.enableClosingConfirmation?.();
      else tg?.disableClosingConfirmation?.();
    } catch (_) {}
  }

  window.ShytphoneActivity?.subscribe?.('app.*', ev => {
    if (ev.type === 'opened') setForeground(ev.detail?.app || null);
    else if (ev.type === 'home') setForeground(null);
  });

  // ---- the Refocus plugin contract ----------------------------------------
  const plugin = {
    web: true,
    async getStatus() {
      return { usageAccess: true, accessibility: true, notificationListener: false, deviceAdmin: false, web: true };
    },
    async getApps() {
      const apps = (window.ShytphoneLauncher?.apps?.() || [])
        .filter(a => a.route && !EXCLUDED.has(a.route) && a.installed !== false)
        .map(a => ({ pkg: PREFIX + a.route, label: a.title || a.route }));
      return { apps };
    },
    async getUsage({ start, end } = {}) {
      flush();
      const days = [];
      for (let d = startOfDay(start || Date.now()); d <= (end || Date.now()); d += DAY) days.push({ day: d, apps: store.usage[d] || {} });
      return { granted: true, days };
    },
    async setConfig({ config: next } = {}) {
      if (next && typeof next === 'object') config = { session: { active: false }, schedules: [], limits: [], ...next };
      syncClosingConfirmation();
      return { ok: true };
    },
    async launchApp({ pkg } = {}) {
      if (String(pkg || '').startsWith(PREFIX)) window.ShytphoneOpenApp?.(String(pkg).slice(PREFIX.length));
      return { ok: true };
    },
    // Android-only permission screens: nothing to open in a Mini App.
    async openAccessibilitySettings() { return { ok: true }; },
    async openUsageAccessSettings() { return { ok: true }; },
    async openNotificationListenerSettings() { return { ok: true }; },
    async requestDeviceAdmin() { return { ok: false }; },
    async removeDeviceAdmin() { return { ok: true }; },
  };

  window.ShytphoneRefocusWeb = plugin;
  window.ShytphoneGuard = { check, blockedReason, _scheduleBlocking: scheduleBlocking, awayLog: () => store.away.slice() };
})();
