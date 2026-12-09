/* Rumi's Home — the app UI (dashboard, customization studio, memories,
 * activities, settings, play). A pure view over the shared store: it never
 * keeps its own copy of settings, memories or mood.
 */
(() => {
'use strict';
const view = document.getElementById('rumiView');
const Art = window.ShytCompanionArt, store = window.ShytphoneRumi, Bus = window.ShytphoneActivity;
if (!view || !Art || !store || !Bus || window.ShytphoneRumiHome) return;
const rt = () => window.ShytphoneRumiRuntime;
const $ = (s, r = view) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rand = (a, b) => a + Math.random() * (b - a);
const META = Art.EXPRESSION_META;

const MOOD_LABEL = { idle: ['Relaxed', '😌'], happy: ['Happy', '😊'], excited: ['Excited', '🤩'], sleepy: ['Sleepy', '😴'], sleeping: ['Sleeping', '💤'], sad: ['Sad', '😢'], angry: ['Grumpy', '💢'], curious: ['Curious', '🤔'], shy: ['Shy', '🙈'], confused: ['Confused', '😵‍💫'], blushing: ['Blushing', '😳'], laughing: ['Laughing', '😆'], thinking: ['Thinking', '💭'], dancing: ['Dancing', '💃'], surprised: ['Surprised', '😲'], mischievous: ['Mischievous', '😼'], love: ['Loved', '🥰'], bored: ['Bored', '🥱'], sassy: ['Sassy', '😏'], yawn: ['Yawning', '🥱'], eating: ['Munching', '🍓'] };
const TRAIT_INFO = { sweet: ['Sweet & affectionate', '🌸'], playful: ['Playful & mischievous', '😜'], cheerful: ['Cheerful & supportive', '🌟'], dramatic: ['Slightly dramatic', '🎭'], teasing: ['Teasing & sarcastic', '😏'], calm: ['Calm & comforting', '🌿'] };
const STYLE_INFO = { cutesy: ['Cutesy', 'Soft, playful “hewwo” energy'], natural: ['Natural', 'Plain, friendly wording'], calm: ['Calm & short', 'Quiet, steady sentences'] };
const PALETTES = [['Strawberry', '#ffdce2', '#f49bb4', '#f26d8b', '#4a2a24'], ['Blueberry', '#cfe3ff', '#7aa6d9', '#5b8bd0', '#223a66'], ['Lavender', '#e6dcff', '#a98fe8', '#8764d8', '#3a2a66'], ['Matcha', '#d8f5df', '#74c796', '#3fae75', '#1f4a33'], ['Honey', '#ffe8c7', '#f5b46a', '#e8873a', '#5a3318'], ['Cloud', '#f2f2f5', '#9a9ab0', '#6f6f90', '#2b2b3a']];
const CAT_LABEL = { head: ['Hats', '🎩'], face: ['Glasses', '👓'], neck: ['Neck', '🧣'], outfit: ['Outfits', '👕'], ears: ['Ears', '🎧'], bow: ['Bows', '🎀'] };
const SOURCE_INFO = {
  music: ['Music & Music v2', '🎧', 'live', 'Headphones, head-bobbing, dancing; reacts to play, pause, new songs and the end.'],
  todo: ['To-Do', '📝', 'live', 'Reminds you about your real next task, celebrates completions, notices overdue tasks.'],
  notes: ['Notes', '📖', 'live', 'Reacts when a note is saved.'],
  gallery: ['Gallery', '📷', 'live', 'Gets excited when you browse photos.'],
  browser: ['Browser', '🌐', 'live', 'Says hi when you come back from the browser.'],
  settings: ['Settings', '⚙️', 'live', 'Gets curious when you customise the phone.'],
  battery: ['Battery', '🔋', 'api', 'Sleepy on low battery. Needs the device’s Battery Status API.'],
  game: ['Games', '🎮', 'live', 'Cheers in Rumi’s Star Catcher. Other games can publish game.* events.'],
  clock: ['Clock', '⏰', 'iface', 'Alarm / timer reactions. The Clock app has no alarms or timers yet, so nothing is published.'],
  calendar: ['Calendar', '📅', 'iface', 'Upcoming-event reminders. Shytphone has no Calendar app yet.'],
  weather: ['Weather', '⛅', 'iface', 'Accessories by weather. Shytphone has no Weather app yet.'],
  download: ['Downloads', '📥', 'iface', 'Download-complete reactions. No downloads app publishes events yet.']
};
const QUICK = ['music.started', 'todo.completed'];

/* ------------------------------------------------------------ characters */
let uidN = 0;
function makeChar(host, { interactive = false } = {}) {
  host.innerHTML = '<div class="rm-fx sc-fx" aria-hidden="true"></div><div class="rm-bubble" role="status" aria-live="polite"></div><div class="sc-float"><div class="sc-actor"><button type="button" class="rm-char-btn" aria-label="Rumi — tap to interact">' + Art.svg({ uid: 'rh' + (++uidN) }) + '</button></div></div><div class="rm-shadow"></div>';
  const c = { host, art: $('.sc-art', host), actor: $('.sc-actor', host), fx: $('.sc-fx', host), bubble: $('.rm-bubble', host), btn: $('.rm-char-btn', host), timers: new Set(), anim: '' };
  if (!interactive) c.btn.tabIndex = -1;
  c.later = (fn, ms) => { const t = setTimeout(() => { c.timers.delete(t); fn(); }, ms); c.timers.add(t); return t; };
  c.look = look => Art.applyLook(c.art, look);
  c.expr = (m, ms) => {
    clearTimeout(c.exprT); const meta = Object.values(META).find(x => x.expr === m);
    const baseline = store.runtime.baseline === 'sleepy' ? 'sleepy' : 'idle';
    const e = m === 'idle' ? baseline : m; c.art.dataset.expr = e;
    const lk = Art.LOOK[e] || [0, 0]; c.art.style.setProperty('--lx', lk[0]); c.art.style.setProperty('--ly', lk[1]);
    c.art.classList.toggle('is-curled', e === 'sleeping');
    if (ms > 0 && m !== 'idle') c.exprT = setTimeout(() => { if (!store.runtime.music || m !== 'dancing') c.expr('idle'); }, ms);
  };
  c.play = name => {
    if (c.anim) c.actor.classList.remove(c.anim);
    if (!name || name === 'stop') { c.anim = ''; return; }
    void c.actor.offsetWidth; c.anim = name; c.actor.classList.add(name);
  };
  c.actor.addEventListener('animationend', e => { if (e.target === c.actor && c.anim && !/dance|sway|chew/.test(c.anim)) { c.actor.classList.remove(c.anim); c.anim = ''; } });
  const GLYPH = { heart: '♥', star: '✦', note: '♪', anger: '!', sweat: '✧' };
  c.emit = kind => {
    if (c.fx.childElementCount > 10 || document.hidden) return;
    const p = document.createElement('span'); p.className = 'sc-p p-' + kind; p.textContent = GLYPH[kind] || '✦';
    p.style.setProperty('--dx', rand(-40, 40).toFixed(0) + 'px'); p.style.setProperty('--rot', rand(-24, 24).toFixed(0) + 'deg'); p.style.setProperty('--dur', rand(1.2, 1.9).toFixed(2) + 's');
    p.addEventListener('animationend', () => p.remove(), { once: true }); setTimeout(() => p.remove(), 2600); c.fx.appendChild(p);
  };
  c.say = (text, ms) => {
    if (!text) return; c.bubble.textContent = text; c.bubble.classList.add('show'); clearTimeout(c.bubbleT);
    c.bubbleT = setTimeout(() => c.bubble.classList.remove('show'), ms || Math.min(6000, 2200 + text.length * 55));
  };
  c.react = r => {
    if (!r) return;
    if (r.mood) c.expr(r.mood, r.ms);
    if (r.anim) { c.play(r.anim); if (r.stopAnimAfter) c.later(() => { if (c.anim === r.anim) c.play('stop'); }, r.stopAnimAfter); }
    (r.fx || []).forEach((k, i) => c.later(() => c.emit(k), i * 160));
    if (r.wave) { c.art.classList.add('pose-up'); c.later(() => c.art.classList.remove('pose-up'), 1700); }
    if (r.say) c.say(r.say);
  };
  c.setMusic = on => { c.actor.classList.toggle('is-music', !!on && !lowMotion()); };
  c.destroy = () => { c.timers.forEach(clearTimeout); clearTimeout(c.exprT); clearTimeout(c.bubbleT); };
  c.look(store.look()); c.setMusic(store.runtime.music);
  return c;
}
const lowMotion = () => store.get().settings.animation === 'low' || store.get().settings.battery || !!store.runtime.lowPower;

/* ----------------------------------------------------------------- state */
const stack = ['home'];
let main = null, preview = null, draft = null, studioTab = 'identity', lookCat = 'head', memEdit = null, game = null, toastT = 0, ticker = 0, unsubs = [];
const screen = () => stack[stack.length - 1];
const titles = { home: 'Rumi’s Home', customize: 'Customize', memories: 'Memories', activities: 'Activities', settings: 'Settings', play: 'Play' };
const cloneAppearance = () => JSON.parse(JSON.stringify(store.get().appearance));
const name = () => store.displayName();
const scene = () => store.SCENES.find(s => s.id === (draft && screen() === 'customize' ? draft.scene : store.get().appearance.scene)) || store.SCENES[0];

function toast(msg) {
  let t = $('.rm-toast'); if (!t) { t = document.createElement('div'); t.className = 'rm-toast'; t.setAttribute('role', 'status'); view.appendChild(t); }
  t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
}
const ago = t => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
const toggle = (id, on, label, hint, extra = '') => `<div class="rm-row"><div><strong>${label}</strong>${hint ? '<small>' + hint + '</small>' : ''}</div><button type="button" class="rm-switch${on ? ' is-on' : ''}" data-set="${id}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" ${extra}><span></span></button></div>`;
const seg = (key, opts, cur) => `<div class="rm-seg" role="group">${opts.map(([v, l]) => `<button type="button" data-seg="${key}" data-v="${v}" class="${cur === v ? 'is-on' : ''}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;

/* ------------------------------------------------------------- rendering */
function shell() {
  const sc = scene(), dark = document.body.dataset.theme !== 'light';
  view.style.setProperty('--rm-a', sc.a); view.style.setProperty('--rm-b', sc.b); view.style.setProperty('--rm-c', sc.c); view.dataset.rmScene = sc.id; view.dataset.rmDeco = sc.deco;
  view.classList.toggle('rm-dim', dark && sc.id !== 'night');
  view.classList.remove('rm-int-low', 'rm-int-high'); const a = store.get().settings.animation; if (a !== 'normal') view.classList.add('rm-int-' + a);
  view.classList.toggle('rm-battery', !!store.get().settings.battery || !!store.runtime.lowPower);
  const s = screen();
  const keepToast = $('.rm-toast');
  view.innerHTML = '<div class="rm-bg" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
    `<header class="rm-top"><button type="button" class="back-btn rm-back" aria-label="${s === 'home' ? 'Close Rumi’s Home' : 'Back'}" data-rm-back>←</button><div class="rm-title"><p class="eyebrow">${s === 'home' ? 'A LITTLE WORLD' : 'RUMI'}</p><h2>${esc(s === 'home' ? name() + '’s Home' : titles[s])}</h2></div><span class="rm-badges" id="rmBadges"></span></header>` +
    `<div class="rm-body" id="rmBody"></div>`;
  if (keepToast) view.appendChild(keepToast);
}
function render() {
  preview?.destroy(); main?.destroy(); preview = main = null;
  shell(); const body = $('#rmBody');
  ({ home: renderHome, customize: renderCustomize, memories: renderMemories, activities: renderActivities, settings: renderSettings, play: renderPlay }[screen()])(body);
  badges(); body.scrollTop = 0;
}

function moodInfo() {
  const m = store.runtime.mood, pres = store.get().presence.state;
  if (pres === 'sleeping') return MOOD_LABEL.sleeping; if (pres === 'hidden') return ['Hiding', '🙈'];
  const e = m.until && m.until < Date.now() || !m.until && m.expr !== 'idle' ? (store.runtime.baseline === 'sleepy' ? 'sleepy' : 'idle') : m.expr;
  return MOOD_LABEL[e] || MOOD_LABEL.idle;
}
function greeting() {
  const k = rt()?.mind.greetKind(); const who = store.addressee();
  const base = { greetMorning: 'Good morning', greetDay: 'Hello', greetEvening: 'Good evening', greetNight: 'Hello, night owl' }[k || 'greetDay'];
  return who ? `${base}, ${esc(who)}!` : base + '!';
}
function chips() {
  const out = [], s = store.get().settings, T = window.ShytphoneTodos;
  const m = moodInfo(); out.push(`<span class="rm-chip mood">${m[1]} ${m[0]}</span>`);
  out.push(`<span class="rm-chip" id="rmAct">${esc(store.runtime.activity.label)}</span>`);
  if (store.runtime.music) out.push('<span class="rm-chip live">🎧 Music playing</span>');
  if (T?.list) { const n = rt()?.mind ? window.ShytphoneRumiMind.pendingTasks(T.list()).length : 0; out.push(`<span class="rm-chip">📝 ${n} pending</span>`); }
  if (store.quiet()) out.push('<span class="rm-chip quiet">🌙 Quiet hours</span>');
  if (s.battery || store.runtime.lowPower) out.push('<span class="rm-chip">🔋 Gentle mode</span>');
  const aff = rt() ? rt().brain.currentAffection(Date.now()) : 55; const hearts = Math.max(1, Math.round(aff / 20));
  out.push(`<span class="rm-chip" title="How close you two are">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)}</span>`);
  return out.join('');
}
function badges() { const b = $('#rmBadges'); if (b) b.textContent = store.get().presence.state === 'sleeping' ? '💤' : store.quiet() ? '🌙' : ''; }

function renderHome(body) {
  const st = store.get(), pres = st.presence.state, daily = rt()?.director.dailyMessage();
  body.innerHTML = `<section class="rm-hero"><div class="rm-greet" id="rmGreet">${greeting()}</div><div class="rm-stage ${pres}" id="rmStage"></div><div class="rm-chips" id="rmChips">${chips()}</div></section>` +
    `<div class="rm-home-intro"><p class="eyebrow">YOUR SPACE WITH RUMI</p><p>Choose what you want to do. Each part of her world has its own quiet place.</p></div>` +
    `<nav class="rm-home-nav" aria-label="Rumi sections">${[['play', 'Play & chat', '🎾', 'Pet, hug, feed, dance or play Star Catcher'], ['customize', 'Make her yours', '🎨', 'Her name, personality, colours and wardrobe'], ['memories', 'Memories', '💭', 'Teach her what matters to you'], ['activities', 'Activities', '⚡', 'Choose which apps she can react to'], ['settings', 'Settings', '⚙️', 'Presence, quiet hours and privacy']].map(([id, l, e, d]) => `<button type="button" data-go="${id}"><span class="rm-nav-icon">${e}</span><span class="rm-nav-copy"><strong>${l}</strong><small>${d}</small></span><span class="rm-nav-arrow" aria-hidden="true">›</span></button>`).join('')}</nav>` +
    `<div class="rm-presence"><span>${pres === 'awake' ? '☀️ Awake and with you' : pres === 'sleeping' ? '💤 Sleeping peacefully' : '🙈 Hidden for now'}</span>${pres === 'awake' ? '<button type="button" data-presence="sleeping">Put to sleep</button><button type="button" data-presence="hidden">Hide</button>' : pres === 'sleeping' ? '<button type="button" class="primary" data-presence="awake">Wake her up</button>' : '<button type="button" class="primary" data-presence="awake">Bring her back</button>'}</div>` +
    (daily ? `<section class="rm-card daily"><p class="eyebrow">TODAY’S LITTLE NOTE</p><p class="rm-daily">${esc(daily.text)}</p>${daily.done ? '<p class="rm-done">✓ Done today — Rumi is proud of you!</p>' : `<button type="button" class="rm-btn" data-daily>${esc(daily.cta)}</button>`}</section>` : '') +
    `<details class="rm-card rm-collapsible"><summary><span><b>Recent moments</b><small>${st.history.length ? `${st.history.length} saved interaction${st.history.length === 1 ? '' : 's'}` : 'Nothing here yet'}</small></span><i>⌄</i></summary><div class="rm-collapsible-body"><div class="rm-card-head">${st.history.length ? '<button type="button" class="rm-link" data-clear-history>Clear history</button>' : ''}</div><ul class="rm-history" id="rmHistory">${historyHtml()}</ul></div></details>` +
    '<p class="rm-foot">Everything Rumi knows stays on this device.</p>';
  main = makeChar($('#rmStage'), { interactive: true });
  if (pres === 'sleeping') { main.expr('sleeping'); main.stage = true; $('#rmStage').classList.add('is-sleeping'); }
  else if (pres === 'hidden') main.expr('idle');
  else { const m = store.runtime.mood; main.expr(m.until > Date.now() ? m.expr : 'idle'); }
  bindChar(main);
}
function historyHtml() {
  const h = store.get().history.slice(0, 6);
  return h.length ? h.map(x => `<li class="${x.kind === 'you' ? 'you' : ''}"><span>${x.kind === 'you' ? '🫵' : '🌸'}</span><em>${esc(x.text)}</em><small>${ago(x.t)}</small></li>`).join('') : '<li class="empty">Nothing yet — say hi by tapping her!</li>';
}
let lastTap = 0;
function bindChar(c) {
  c.btn.addEventListener('click', () => {
    if (store.get().presence.state !== 'awake') return;
    const t = Date.now(), d = t - lastTap < 340; lastTap = d ? 0 : t; rt()?.director.interact(d ? 'doubleTap' : 'tap', 'home');
  });
}

/* ------------------------------------------------------------- customize */
function renderCustomize(body) {
  if (!draft) draft = cloneAppearance();
  const d = store.get(), dirty = JSON.stringify(draft) !== JSON.stringify(d.appearance);
  const tabs = [['identity', 'Identity'], ['look', 'Look'], ['express', 'Expressions']];
  body.innerHTML = `<div class="rm-preview"><div class="rm-stage small" id="rmPreview"></div></div>` +
    `<div class="rm-tabs" role="tablist">${tabs.map(([id, l]) => `<button type="button" role="tab" data-tab="${id}" class="${studioTab === id ? 'is-on' : ''}" aria-selected="${studioTab === id}">${l}</button>`).join('')}</div><div id="rmStudio" class="rm-studio"></div>` +
    (studioTab === 'look' ? `<div class="rm-savebar"><span>${dirty ? '● Unsaved preview' : '✓ Saved'}</span><button type="button" class="rm-btn ghost" data-look-reset>Reset to default</button><button type="button" class="rm-btn ghost" data-look-revert ${dirty ? '' : 'disabled'}>Revert</button><button type="button" class="rm-btn" data-look-save ${dirty ? '' : 'disabled'}>Save look</button></div>` : '');
  preview = makeChar($('#rmPreview')); preview.look({ colors: draft.colors, items: draft.items, overlay: {} });
  preview.expr('idle'); preview.later(() => preview.react({ mood: 'curious', anim: 'a-tilt-r', ms: 2200 }), 300);
  const box = $('#rmStudio');
  if (studioTab === 'identity') identityPanel(box); else if (studioTab === 'look') lookPanel(box); else expressPanel(box);
}
function identityPanel(box) {
  const i = store.get().identity, p = store.get().personality;
  const f = (k, l, ph, v, max) => `<label class="rm-field"><span>${l}</span><input type="text" data-id="${k}" value="${esc(v)}" placeholder="${ph}" maxlength="${max}" autocomplete="off"></label>`;
  box.innerHTML = `<div class="rm-card">${f('name', 'Her name', 'Rumi', i.name, 24)}${f('userName', 'Your name', 'What should she know you as?', i.userName, 32)}${f('nickname', 'Nickname (optional)', 'A cute nickname', i.nickname, 32)}${f('address', 'How she addresses you', 'e.g. “boss”, “Alex”, “friend”', i.address, 32)}<p class="rm-hint">She’ll prefer: how she addresses you → nickname → name. She only uses it now and then, not in every message.</p></div>` +
    `<div class="rm-card"><p class="eyebrow">PERSONALITY</p><div class="rm-traits">${store.TRAITS.map(t => `<button type="button" data-trait="${t}" class="${p.trait === t ? 'is-on' : ''}" aria-pressed="${p.trait === t}"><span>${TRAIT_INFO[t][1]}</span>${TRAIT_INFO[t][0]}</button>`).join('')}</div>` +
    `<p class="eyebrow">SPEAKING STYLE</p><div class="rm-styles">${store.STYLES.map(t => `<button type="button" data-style="${t}" class="${p.style === t ? 'is-on' : ''}" aria-pressed="${p.style === t}"><strong>${STYLE_INFO[t][0]}</strong><small>${STYLE_INFO[t][1]}</small></button>`).join('')}</div>${toggle('emoji', p.emoji, 'Use emoji', 'Turn off for text-only messages')}` +
    `<button type="button" class="rm-btn ghost" data-sample>Hear a sample</button></div>`;
}
function lookPanel(box) {
  const A = draft;
  const sw = (k, l) => `<label class="rm-color"><input type="color" data-color="${k}" value="${A.colors[k]}" aria-label="${l}"><span>${l}</span></label>`;
  const items = Art.listAccessories(lookCat);
  box.innerHTML = `<div class="rm-card"><p class="eyebrow">COLOURS</p><div class="rm-colors">${sw('primary', 'Body')}${sw('secondary', 'Bow & outfit')}${sw('accent', 'Accent')}${sw('eyes', 'Eyes')}</div>` +
    `<div class="rm-palettes">${PALETTES.map((p, i) => `<button type="button" data-palette="${i}" aria-label="${p[0]} palette"><i style="background:${p[1]}"></i><i style="background:${p[2]}"></i><i style="background:${p[3]}"></i></button>`).join('')}</div></div>` +
    `<div class="rm-card"><p class="eyebrow">WARDROBE</p><div class="rm-cats">${Art.CATEGORIES.map(c => `<button type="button" data-cat="${c}" class="${lookCat === c ? 'is-on' : ''}">${CAT_LABEL[c][1]} ${CAT_LABEL[c][0]}</button>`).join('')}</div>` +
    `<div class="rm-items">${lookCat === 'bow' ? '' : `<button type="button" data-item="none" class="${A.items[lookCat] === 'none' || !A.items[lookCat] ? 'is-on' : ''}"><span>∅</span>None</button>`}${items.map(it => `<button type="button" data-item="${it.id}" class="${A.items[lookCat] === it.id ? 'is-on' : ''}"><span>${it.icon}</span>${esc(it.label)}</button>`).join('')}</div></div>` +
    `<div class="rm-card"><p class="eyebrow">BACKGROUND & THEME</p><div class="rm-scenes">${store.SCENES.map(s => `<button type="button" data-scene="${s.id}" class="${A.scene === s.id ? 'is-on' : ''}" style="background:linear-gradient(160deg,${s.a},${s.b} 55%,${s.c})"><span>${s.label}</span></button>`).join('')}</div></div>`;
}
function expressPanel(box) {
  box.innerHTML = `<div class="rm-card"><p class="eyebrow">PREVIEW HER EXPRESSIONS</p><div class="rm-exprs">${Art.STUDIO_EXPRESSIONS.map(id => `<button type="button" data-expr="${id}"><span>${META[id].emoji}</span>${META[id].label}</button>`).join('')}</div><p class="rm-hint">Tap one to see her act it out. Expressions are previews only — her real mood depends on what’s happening.</p></div>`;
}
function refreshPreview() {
  if (!preview) return; preview.look({ colors: draft.colors, items: draft.items, overlay: {} });
  const sc = store.SCENES.find(s => s.id === draft.scene) || store.SCENES[0]; view.style.setProperty('--rm-a', sc.a); view.style.setProperty('--rm-b', sc.b); view.style.setProperty('--rm-c', sc.c); view.dataset.rmScene = sc.id; view.dataset.rmDeco = sc.deco;
  const dirty = JSON.stringify(draft) !== JSON.stringify(store.get().appearance), bar = $('.rm-savebar');
  if (bar) { bar.querySelector('span').textContent = dirty ? '● Unsaved preview' : '✓ Saved'; bar.querySelector('[data-look-save]').disabled = !dirty; bar.querySelector('[data-look-revert]').disabled = !dirty; }
}

/* -------------------------------------------------------------- memories */
function renderMemories(body) {
  const mems = store.memories.list(), cats = store.CATEGORIES, i = store.get().identity;
  const edit = memEdit && mems.find(m => m.id === memEdit);
  body.innerHTML = `<div class="rm-card rm-intro"><p><strong>Rumi only remembers what you save here.</strong> You can edit, turn off or delete anything, anytime. Memories stay on this device and are never shared with other apps.</p></div>` +
    `<div class="rm-card"><p class="eyebrow">BASICS</p><p class="rm-basics">${i.userName || i.nickname || i.address ? `<b>${esc(i.userName || '—')}</b>${i.nickname ? ' · “' + esc(i.nickname) + '”' : ''}${i.address ? ' · she says “' + esc(i.address) + '”' : ''}` : 'She doesn’t know your name yet.'}</p><button type="button" class="rm-link" data-goto-identity>Edit name & nickname</button></div>` +
    `<form class="rm-card rm-memform" id="rmMemForm"><p class="eyebrow">${edit ? 'EDIT MEMORY' : 'TEACH HER SOMETHING'}</p><label class="rm-field"><span>Category</span><select name="category">${cats.map(c => `<option value="${c.id}" ${edit?.category === c.id ? 'selected' : ''}>${c.emoji} ${c.label}</option>`).join('')}</select></label>` +
    `<label class="rm-field"><span>What should she remember?</span><textarea name="text" rows="2" maxlength="280" placeholder="e.g. I love lo-fi beats while studying" required>${esc(edit?.text || '')}</textarea></label>` +
    `<div class="rm-two"><label class="rm-field"><span>Date (optional)</span><input type="date" name="date" value="${edit?.date || ''}"></label><label class="rm-check"><input type="checkbox" name="yearly" ${edit?.yearly ? 'checked' : ''}> Every year</label></div>` +
    `<div class="rm-btn-row"><button type="submit" class="rm-btn">${edit ? 'Save changes' : '💾 Remember this'}</button>${edit ? '<button type="button" class="rm-btn ghost" data-mem-cancel>Cancel</button>' : ''}</div></form>` +
    `<div class="rm-card"><p class="eyebrow">MEMORY CATEGORIES</p>${cats.map(c => { const n = mems.filter(m => m.category === c.id).length; return `<div class="rm-row"><div><strong>${c.emoji} ${c.label}</strong><small>${n} saved · ${store.memories.enabled(c.id) ? 'she may mention these' : 'switched off — never used'}</small></div><button type="button" class="rm-switch${store.memories.enabled(c.id) ? ' is-on' : ''}" data-memcat="${c.id}" role="switch" aria-checked="${store.memories.enabled(c.id)}" aria-label="Use ${c.label}"><span></span></button></div>`; }).join('')}</div>` +
    `<div class="rm-card"><p class="eyebrow">SAVED (${mems.length})</p>${mems.length ? '<ul class="rm-mems">' + mems.map(m => { const c = cats.find(x => x.id === m.category); return `<li class="${store.memories.enabled(m.category) ? '' : 'off'}" data-mem="${m.id}"><span>${c.emoji}</span><div><p>${esc(m.text)}</p><small>${c.label}${m.date ? ' · ' + m.date + (m.yearly ? ' (yearly)' : '') : ''}</small></div><button type="button" data-mem-edit="${m.id}" aria-label="Edit memory">✎</button><button type="button" data-mem-del="${m.id}" aria-label="Delete memory">🗑</button></li>`; }).join('') + '</ul>' : '<p class="rm-empty">Nothing saved yet. She won’t pretend to remember anything you haven’t told her.</p>'}</div>` +
    `<div class="rm-card"><p class="eyebrow">BACKUP</p><div class="rm-btn-row"><button type="button" class="rm-btn ghost" data-mem-export ${mems.length ? '' : 'disabled'}>Export</button><label class="rm-btn ghost rm-file">Import<input type="file" accept="application/json,.json" data-mem-import hidden></label><button type="button" class="rm-btn danger" data-mem-clear ${mems.length ? '' : 'disabled'}>Clear all</button></div></div>`;
}

/* ------------------------------------------------------------ activities */
function renderActivities(body) {
  const info = Object.fromEntries(Bus.sources().map(s => [s.source, s])), S = store.get().settings;
  const hasBattery = typeof navigator.getBattery === 'function';
  body.innerHTML = `<div class="rm-card rm-intro"><p>Apps tell Rumi what happened through one shared activity bus. She only reacts to <strong>real events</strong> — apps that don’t publish anything yet are shown honestly below.</p></div>` +
    `<div class="rm-card">${Object.keys(SOURCE_INFO).map(k => { const [label, emoji, kind, desc] = SOURCE_INFO[k], s = info[k] || {}; const unsupported = kind === 'api' && !hasBattery;
      const status = unsupported ? '<em class="off">Not supported on this device</em>' : s.count ? `<em class="live">● ${s.count} event${s.count > 1 ? 's' : ''} · last ${ago(s.last)}</em>` : kind === 'iface' ? '<em class="wait">Interface ready · the app doesn’t publish events yet</em>' : '<em class="wait">Listening · no events yet</em>';
      return `<div class="rm-row act"><div><strong>${emoji} ${label}</strong><small>${desc}</small>${status}</div><button type="button" class="rm-switch${S.sources[k] !== false ? ' is-on' : ''}" data-source="${k}" role="switch" aria-checked="${S.sources[k] !== false}" aria-label="React to ${label}"><span></span></button></div>`; }).join('')}</div>` +
    `<div class="rm-card"><p class="eyebrow">RECENT EVENTS (THIS SESSION)</p><ul class="rm-history">${Bus.recent(10).filter(e => e.source !== 'app').map(e => `<li><span>⚡</span><em>${esc(e.source)} · ${esc(e.type)}</em><small>${ago(e.at)}</small></li>`).join('') || '<li class="empty">Nothing yet. Play a song or complete a task!</li>'}</ul></div>`;
}

/* -------------------------------------------------------------- settings */
function renderSettings(body) {
  const s = store.get().settings, q = s.quiet;
  const quickApps = [['gallery','Gallery'],['music','Music'],['musicV2','Music 2'],['notes','Notes'],['journal','Journal'],['shytlyf','Shyt Lyf'],['todo','To-do'],['goals','Goals'],['clock','Clock'],['calculator','Calculator'],['browser','Browser'],['widgets','Widgets'],['records','Records'],['sheeshLyf',"Sheesh's Lyf"],['sheeshLyf2',"Sheesh's Lyf 2"],['appstore','Shyt Store']];
  body.innerHTML = `<div class="rm-card">${toggle('enabled', s.enabled, 'Orbies are on', 'Turn off to put your floating companion away')}${toggle('floating', s.floating, 'Floating Orbi', 'Let your selected Orbi float above every app')}${toggle('reactions', s.reactions, 'Activity reactions', 'React to music, tasks and other apps')}${toggle('random', s.random, 'Random moments', 'Little thoughts, waves and idle surprises')}${toggle('bubbles', s.bubbles, 'Message bubbles', 'Speech bubbles from time to time')}${toggle('reminders', s.reminders, 'Task reminders', 'Gentle nudges from your real To-Do list')}${toggle('sound', s.sound, 'Sound effects', 'Soft blips and chimes (off by default)')}${toggle('battery', s.battery, 'Battery-friendly mode', 'Fewer, calmer animations. Also kicks in on low battery')}</div>` +
    `<div class="rm-card"><p class="eyebrow">ORBI QUICK ACTION</p>${toggle('quickActionEnabled', s.quickActionEnabled !== false, 'Show Quick action', 'Keep the sixth button active in the floating Orbi panel')}<label class="rm-field"><span>Launch this app</span><select data-quick-action>${quickApps.map(([id,label])=>`<option value="${id}" ${(s.quickAction||'gallery')===id?'selected':''}>${label}</option>`).join('')}</select></label><p class="rm-hint">Choose any installed Shytphone app. The Quick action tile will launch it directly.</p></div>`;
    `<div class="rm-card"><div class="rm-row col"><div><strong>Message frequency</strong><small>How often she speaks up on her own</small></div>${seg('frequency', [['calm', 'Calm'], ['normal', 'Normal'], ['chatty', 'Chatty']], s.frequency)}</div><div class="rm-row col"><div><strong>Animation intensity</strong><small>Low is gentler and uses less battery</small></div>${seg('animation', [['low', 'Low'], ['normal', 'Normal'], ['high', 'Lively']], s.animation)}</div></div>` +
    `<div class="rm-card">${toggle('quiet', q.on, 'Quiet hours', 'No bubbles, reminders or dancing. She just rests.')}<div class="rm-two ${q.on ? '' : 'dim'}"><label class="rm-field"><span>From</span><input type="time" data-quiet="from" value="${q.from}" ${q.on ? '' : 'disabled'}></label><label class="rm-field"><span>Until</span><input type="time" data-quiet="to" value="${q.to}" ${q.on ? '' : 'disabled'}></label></div><p class="rm-hint">${q.on ? (store.quiet() ? '🌙 Quiet hours are active right now.' : 'Quiet hours are scheduled.') : 'Phone Focus mode (quick settings) also keeps her quiet.'}</p></div>` +
    `<div class="rm-card"><p class="eyebrow">DATA</p><div class="rm-btn-row"><button type="button" class="rm-btn ghost" data-reset-pos>Reset floating position</button><button type="button" class="rm-btn ghost" data-clear-history>Clear interaction history</button><button type="button" class="rm-btn danger" data-reset-all>Reset Rumi</button></div><p class="rm-hint">“Reset Rumi” restores her name, look and settings. Your memories are kept — clear those in Memories.</p></div>`;
}

/* ------------------------------------------------------------------ play */
function renderPlay(body) {
  const best = store.get().runtime.gameBest;
  body.innerHTML = `<div class="rm-stage small" id="rmStage"></div><div class="rm-play">${[['pet', 'Pet', '🖐️'], ['hug', 'Hug', '🤗'], ['feed', 'Feed', '🍓'], ['dance', 'Dance', '💃'], ['play', 'Fetch', '🧶'], ['talk', 'Chat', '💬']].map(([id, l, e]) => `<button type="button" data-play="${id}"><span>${e}</span>${l}</button>`).join('')}</div>` +
    `<section class="rm-card"><div class="rm-card-head"><p class="eyebrow">STAR CATCHER</p><small>Best: ${best}</small></div><p class="rm-hint">Catch as many stars as you can in 20 seconds. Rumi cheers you on!</p><div class="rm-arena" id="rmArena" aria-live="polite"><button type="button" class="rm-btn" data-game-start>Start</button></div></section>`;
  main = makeChar($('#rmStage'), { interactive: true }); main.expr('happy', 1800); bindChar(main);
}
function startGame() {
  const arena = $('#rmArena'); if (!arena || game) return;
  game = { score: 0, left: 20, timers: [] }; Bus.publish('game', 'started', { game: 'star-catcher' });
  arena.innerHTML = '<div class="rm-hud"><b id="rmScore">0</b> ⭐ · <span id="rmLeft">20</span>s</div>';
  const spawn = () => {
    if (!game) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'rm-star'; b.textContent = '⭐'; b.setAttribute('aria-label', 'Catch the star');
    b.style.left = rand(4, 84) + '%'; b.style.top = rand(18, 80) + '%';
    b.addEventListener('click', () => { if (!game) return; game.score++; $('#rmScore').textContent = game.score; b.classList.add('pop'); setTimeout(() => b.remove(), 150); main?.react({ mood: 'happy', anim: 'a-hop', fx: ['star'], ms: 600 }); });
    arena.appendChild(b); setTimeout(() => b.remove(), 1500); game.timers.push(setTimeout(spawn, rand(450, 850)));
  };
  spawn();
  game.tick = setInterval(() => { if (!game) return; game.left--; const l = $('#rmLeft'); if (l) l.textContent = game.left; if (game.left <= 0) endGame(); }, 1000);
}
function endGame() {
  if (!game) return; const g = game; game = null; clearInterval(g.tick); g.timers.forEach(clearTimeout);
  const best = store.get().runtime.gameBest, won = g.score >= 12 || g.score > best && g.score >= 5;
  if (g.score > best) store.setRuntimeSaved('gameBest', g.score);
  Bus.publish('game', won ? 'won' : 'lost', { game: 'star-catcher', score: g.score });
  const arena = $('#rmArena'); if (arena) arena.innerHTML = `<div class="rm-result"><b>${g.score} ⭐</b><span>${won ? 'Amazing!' : 'Nice try!'}${g.score > best ? ' New best!' : ''}</span><button type="button" class="rm-btn" data-game-start>Play again</button></div>`;
}

/* ------------------------------------------------------------ interaction */
function go(s) { if (s === screen()) return; endGame(); stack.push(s); if (s === 'customize') { draft = cloneAppearance(); studioTab = 'identity'; Bus.publish('rumi', 'studioOpened', {}); } render(); }
function back() { if (stack.length <= 1) return false; endGame(); const leaving = stack.pop(); if (leaving === 'customize') { draft = null; } render(); return true; }

view.addEventListener('click', e => {
  const t = e.target, q = sel => t.closest(sel);
  let el;
  if (q('[data-rm-back]')) { if (!back()) document.getElementById('navHome')?.click(); return; }
  if ((el = q('[data-go]'))) return void go(el.dataset.go);
  if ((el = q('[data-presence]'))) return void setPresence(el.dataset.presence);
  if (q('[data-daily]')) { e.preventDefault(); e.stopPropagation(); rt()?.director.completeDaily(); render(); return; }
  if (q('[data-clear-history]')) { store.clearHistory(); return; }
  if ((el = q('[data-set]'))) { const k = el.dataset.set, S = store.get().settings;
    if (k === 'emoji') store.patch('personality', { emoji: !store.get().personality.emoji });
    else if (k === 'quiet') store.patch('settings', { quiet: { on: !S.quiet.on } });
    else store.setSetting(k, !S[k]); return void render(); }
  if ((el = q('[data-seg]'))) { store.setSetting(el.dataset.seg, el.dataset.v); return void render(); }
  if ((el = q('[data-source]'))) { store.setSource(el.dataset.source, store.get().settings.sources[el.dataset.source] === false); return void render(); }
  if ((el = q('[data-memcat]'))) { store.memories.setCategory(el.dataset.memcat, !store.memories.enabled(el.dataset.memcat)); return void render(); }
  if ((el = q('[data-tab]'))) { studioTab = el.dataset.tab; return void render(); }
  if ((el = q('[data-trait]'))) { store.patch('personality', { trait: el.dataset.trait }); toast('Personality saved 💾'); render(); return void say(rt()?.mind.line('supportive', { plain: true })); }
  if ((el = q('[data-style]'))) { store.patch('personality', { style: el.dataset.style }); toast('Style saved 💾'); render(); return void say(rt()?.mind.line('greetDay', { plain: true })); }
  if (q('[data-sample]')) return void say(rt()?.mind.line(['supportive', 'thought', 'todoDone'][Math.floor(Math.random() * 3)], { plain: true, forceName: true }));
  if ((el = q('[data-cat]'))) { lookCat = el.dataset.cat; return void render(); }
  if ((el = q('[data-item]'))) { draft.items[lookCat] = el.dataset.item; refreshPreview(); view.querySelectorAll('[data-item]').forEach(b => b.classList.toggle('is-on', b === el)); return void preview.react({ mood: 'happy', anim: 'a-hop', ms: 1500 }); }
  if ((el = q('[data-scene]'))) { draft.scene = el.dataset.scene; refreshPreview(); view.querySelectorAll('[data-scene]').forEach(b => b.classList.toggle('is-on', b === el)); return; }
  if ((el = q('[data-palette]'))) { const p = PALETTES[+el.dataset.palette]; draft.colors = { primary: p[1], secondary: p[2], accent: p[3], eyes: p[4] }; refreshPreview(); return void render(); }
  if (q('[data-look-save]')) { store.replaceAppearance(JSON.parse(JSON.stringify(draft))); toast('Look saved — the floating Rumi updated too 💾'); preview?.react({ mood: 'excited', anim: 'a-spin', fx: ['star', 'heart'], ms: 2400 }); return void refreshPreview(); }
  if (q('[data-look-revert]')) { draft = cloneAppearance(); return void render(); }
  if (q('[data-look-reset]')) { draft = store.defaults().appearance; refreshPreview(); toast('Back to default — press Save to keep it'); return void render(); }
  if ((el = q('[data-expr]'))) { const m = META[el.dataset.expr]; preview.react({ mood: m.expr, anim: m.anim, ms: m.ms, stopAnimAfter: m.anim === 'a-dance' ? m.ms : 0, fx: m.expr === 'excited' ? ['star', 'star'] : m.expr === 'dancing' ? ['note', 'note'] : m.expr === 'blushing' ? ['heart'] : [] }); return; }
  if ((el = q('[data-mem-edit]'))) { memEdit = el.dataset.memEdit; render(); return void $('#rmMemForm')?.scrollIntoView?.({ block: 'center' }); }
  if (q('[data-mem-cancel]')) { memEdit = null; return void render(); }
  if ((el = q('[data-mem-del]'))) { if (confirm('Delete this memory? Rumi will forget it.')) { store.memories.remove(el.dataset.memDel); render(); } return; }
  if (q('[data-goto-identity]')) { stack.push('customize'); draft = cloneAppearance(); studioTab = 'identity'; return void render(); }
  if (q('[data-mem-export]')) return void exportMemories();
  if (q('[data-mem-clear]')) { if (confirm('Clear ALL of Rumi’s memories? This cannot be undone.')) { store.memories.clear(); toast('All memories cleared'); render(); } return; }
  if ((el = q('[data-play]'))) return void rt()?.director.interact(el.dataset.play, 'home');
  if (q('[data-game-start]')) return void startGame();
  if (q('[data-reset-pos]')) { window.ShytphoneCompanion?.resetPosition?.(); return void toast('Floating Rumi is back at her spot'); }
  if (q('[data-reset-all]')) { if (confirm('Reset Rumi’s name, look and settings? Memories are kept.')) { const m = store.memories.list(), c = Object.assign({}, store.get().memoryCategories); store.resetAll(); m.slice().reverse().forEach(x => store.memories.add(x)); Object.keys(c).forEach(k => store.memories.setCategory(k, c[k])); draft = null; toast('Rumi was reset'); render(); } }
});
view.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.id) { store.patch('identity', { [t.dataset.id]: t.value }); clearTimeout(view._idT); view._idT = setTimeout(() => { toast('Saved 💾'); if (t.dataset.id === 'name' && !t.value.trim()) return; }, 700); }
  else if (t.dataset.color) { draft.colors[t.dataset.color] = t.value; refreshPreview(); }
});
view.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.quiet) { store.patch('settings', { quiet: { [t.dataset.quiet]: t.value } }); render(); }
  else if (t.matches('[data-quick-action]')) { store.setSetting('quickAction', t.value); toast('Quick action updated'); }\n  else if (t.matches('[data-mem-import]')) importMemories(t.files && t.files[0]);
});
view.addEventListener('submit', e => {
  if (e.target.id !== 'rmMemForm') return; e.preventDefault();
  const f = new FormData(e.target), m = { category: f.get('category'), text: f.get('text'), date: f.get('date') || '', yearly: f.get('yearly') === 'on' };
  const saved = memEdit ? store.memories.update(memEdit, m) : store.memories.add(m);
  if (!saved) return void toast('Please write something for her to remember');
  memEdit = null; toast('💾 Saved to Rumi’s memory'); Bus.publish('rumi', 'memorySaved', {}); render();
});
function say(t) { if (t) { (main || preview)?.say(t); store.addHistory('rumi', t); } }
function setPresence(state) {
  store.setPresence(state, 'home');
  const msg = state === 'sleeping' ? 'Nighty night… 💤' : state === 'hidden' ? 'Peekaboo later!' : 'Hewwooo again!';
  render(); main?.say(msg); if (state === 'awake') main?.react({ mood: 'happy', anim: 'a-hop', fx: ['star'], ms: 2400, wave: true });
}
function exportMemories() {
  const url = URL.createObjectURL(new Blob([store.memories.export()], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = 'rumi-memories.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); toast('Exported to a file');
}
async function importMemories(file) {
  if (!file) return;
  try {
    if (file.size > 1_000_000) throw new Error('That file is too large.');
    const r = store.memories.import(await file.text()); toast(`Imported ${r.added} · skipped ${r.skipped}`); render();
  } catch (err) { toast(err.message || 'Import failed'); }
}

/* ------------------------------------------------------ live subscriptions */
function liveUpdate() {
  const c = $('#rmChips'); if (c) c.innerHTML = chips(); const g = $('#rmGreet'); if (g) g.innerHTML = greeting(); const h = $('#rmHistory'); if (h) h.innerHTML = historyHtml(); badges();
}
function subscribe() {
  unsubs.push(store.onPerform((r, origin) => {
    if (view.classList.contains('hidden') || !main) return;
    if (r.interaction === 'tap' && r.mood !== 'angry' && Math.random() < 0.3) r = Object.assign({}, r, { mood: 'blushing', fx: ['heart'] });
    main.react(r); if (r.extra) main.later(() => main.say(r.extra), 2600); setTimeout(liveUpdate, 50);
  }));
  unsubs.push(store.subscribe((section, meta) => {
    if (view.classList.contains('hidden')) return;
    if (section === 'runtime' || section === 'overlay') { if (main) { main.setMusic(store.runtime.music); main.look(store.look()); } liveUpdate(); return; }
    if (section === 'history') { const h = $('#rmHistory'); if (h) h.innerHTML = historyHtml(); return; }
    if (section === 'appearance' && main) { main.look(store.look()); return; }
    if ((section === 'presence' && meta.origin !== 'home') || section === 'all') render();
  }));
  ticker = setInterval(() => { if (!view.classList.contains('hidden') && !document.hidden && screen() === 'home') liveUpdate(); }, 30000);
}

window.ShytphoneRumiHome = {
  open() { document.body.classList.add('rumi-open'); stack.length = 1; draft = null; memEdit = null; unsubs.forEach(f => f()); unsubs = []; clearInterval(ticker); render(); subscribe(); const g = rt()?.director.homeOpened(); if (g?.extra) setTimeout(() => main?.say(g.extra), 3000); },
  close() { document.body.classList.remove('rumi-open'); endGame(); unsubs.forEach(f => f()); unsubs = []; clearInterval(ticker); preview?.destroy(); main?.destroy(); preview = main = null; draft = null; },
  back, go: s => { if (titles[s]) go(s); }, screen
};
})();
