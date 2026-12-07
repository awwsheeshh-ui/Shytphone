import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

await import('../web/js/companion-brain.js');
await import('../web/js/companion-art.js');
await import('../web/js/rumi-wardrobe.js');
await import('../web/js/rumi-store.js');
await import('../web/js/rumi-mind.js');
await import('../web/js/rumi-director.js');
await import('../web/js/rumi-events.js');
const { ShytphoneRumiStore: Store, ShytphoneRumiMind: Mind, ShytphoneRumiDirector: Director, ShytCompanionArt: Art, ShytCompanionBrain: Brain, ShytphoneActivity: Bus } = globalThis;

const directors = [];
const seeded = (seed = 5) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const memStorage = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m }; };
const at = (h, m = 0) => new Date(2025, 5, 15, h, m);
function setup({ hour = 14, todos = null, settings = {}, rng = seeded(), storage = memStorage() } = {}) {
  let t = 1_000_000_000;
  const store = Store.create({ storage, scope: 'test:', now: () => t });
  for (const [k, v] of Object.entries(settings)) store.setSetting(k, v);
  const mind = Mind.create({ store, rng, now: () => t, hour: () => hour });
  const performed = [];
  store.onPerform(r => performed.push(r));
  const director = Director.create({ store, mind, bus: { subscribe: () => () => {} }, Brain, rng, now: () => t, date: () => at(hour), todos: () => todos,
    env: { hidden: () => false, blocked: () => false, focus: () => false } });
  directors.push(director);
  return { store, mind, director, performed, advance: ms => { t += ms; }, storage };
}
const ev = (source, type, detail = {}) => ({ source, type, name: source + '.' + type, detail, at: Date.now() });

/* ---------------------------------------------------------------- store */
test('store: defaults, sanitising and persistence', () => {
  const s = memStorage();
  const a = Store.create({ storage: s, scope: 'u:' });
  assert.equal(a.get().identity.name, 'Rumi');
  a.patch('identity', { name: 'Mochi', userName: 'Alex' });
  a.setColor('primary', '#cfe3ff'); a.setItem('head', 'beanie'); a.setScene('night');
  a.setSetting('frequency', 'chatty'); a.flush();
  const b = Store.create({ storage: s, scope: 'u:' });
  assert.equal(b.get().identity.name, 'Mochi'); assert.equal(b.get().appearance.colors.primary, '#cfe3ff');
  assert.equal(b.get().appearance.items.head, 'beanie'); assert.equal(b.get().appearance.scene, 'night'); assert.equal(b.get().settings.frequency, 'chatty');
  const bad = Store.sanitize({ appearance: { colors: { primary: 'javascript:alert(1)' }, items: { head: '<script>' }, scene: 'x' }, settings: { frequency: 'loud', quiet: { from: '99:99' } }, identity: { name: '   ' } });
  assert.equal(bad.appearance.colors.primary, '#ffdce2'); assert.equal(bad.appearance.items.head, 'none'); assert.equal(bad.settings.frequency, 'normal');
  assert.equal(bad.settings.quiet.from, '22:00'); assert.equal(bad.identity.name, 'Rumi');
  a.resetAppearance(); assert.equal(a.get().appearance.items.head, 'none'); assert.equal(a.get().appearance.colors.primary, '#ffdce2');
});

test('store: subscribers see changes immediately (what keeps Home and the floating Rumi in sync)', () => {
  const st = Store.create({ storage: memStorage() }); const seen = [];
  st.subscribe(section => seen.push(section));
  st.setColor('eyes', '#223a66'); st.setPresence('sleeping', 'home'); st.setOverlay('ears', 'headphones');
  assert.deepEqual(seen, ['appearance', 'presence', 'overlay']);
  assert.equal(st.look().overlay.ears, 'headphones');
});

test('store: migrates the first floating companion preferences once', () => {
  const legacy = JSON.stringify({ opts: { enabled: false, random: false, bubbles: true, frequency: 'calm' }, sleeping: true, sleepAt: 5, brain: { affection: 80, energy: 50, lastInteraction: 1 } });
  const st = Store.create({ storage: memStorage({ 'u:shytphone-companion-v2': legacy }), scope: 'u:' });
  assert.equal(st.get().settings.floating, false); assert.equal(st.get().settings.random, false); assert.equal(st.get().settings.frequency, 'calm');
  assert.equal(st.get().presence.state, 'sleeping'); assert.equal(st.get().runtime.bond.affection, 80);
});

test('store: quiet hours handle the midnight wrap', () => {
  const s = Store.defaults().settings; s.quiet = { on: true, from: '22:00', to: '07:00' };
  assert.equal(Store.inQuietHours(s, at(23)), true); assert.equal(Store.inQuietHours(s, at(3)), true);
  assert.equal(Store.inQuietHours(s, at(7)), false); assert.equal(Store.inQuietHours(s, at(14)), false);
  s.quiet.on = false; assert.equal(Store.inQuietHours(s, at(23)), false);
});

test('memories: add, edit, delete, categories, export/import and clear', () => {
  const { store } = setup(); const M = store.memories;
  const a = M.add({ category: 'favorites', text: 'lo-fi beats' }); const b = M.add({ category: 'dates', text: 'Mum’s birthday', date: '2025-06-16', yearly: true });
  assert.equal(M.list().length, 2); assert.ok(store.runtime.lastSaved > 0, 'save indicator timestamp');
  assert.equal(M.add({ category: 'notes', text: '   ' }), null, 'empty text is rejected');
  M.update(a.id, { category: 'favorites', text: 'jazz' }); assert.equal(M.list().find(m => m.id === a.id).text, 'jazz');
  M.setCategory('favorites', false); assert.equal(M.list({ usable: true }).length, 1);
  const dump = M.export(); assert.equal(JSON.parse(dump).app, 'shytphone-rumi-memories');
  M.clear(); assert.equal(M.list().length, 0);
  assert.deepEqual(M.import(dump), { added: 2, skipped: 0 }); assert.deepEqual(M.import(dump), { added: 0, skipped: 2 }, 'importing twice does not duplicate');
  assert.throws(() => M.import('{"nope":1}'), /not a Rumi memory export/); assert.throws(() => M.import('<<'), /not valid JSON/);
  M.remove(M.list()[0].id); assert.equal(M.list().length, 1);
});

/* ----------------------------------------------------------------- mind */
test('mind: uses the saved name only occasionally, never in every message', () => {
  const { store, mind } = setup({ rng: seeded(11) }); store.patch('identity', { userName: 'Alex' });
  let named = 0; const N = 60;
  for (let i = 0; i < N; i++) if (/Alex/.test(mind.line('greetDay') || '')) named++;
  assert.ok(named > 0 && named < N * 0.6, 'named ' + named + ' of ' + N);
  const none = setup().mind; assert.equal(/\{n\}|undefined/.test(none.line('greetMorning')), false, 'no leftover tokens without a name');
});

test('mind: task lines come only from real task data', () => {
  const list = [{ id: '1', title: 'Later task', due: '2025-06-30' }, { id: '2', title: 'Overdue task', due: '2025-06-01' }, { id: '3', title: 'Done', completed: true }, { id: '4', title: '  ' }];
  const n = Mind.nextTask(list, '2025-06-15'); assert.equal(n.task.id, '2'); assert.equal(n.group, 'overdue');
  assert.equal(Mind.nextTask([], '2025-06-15'), null); assert.equal(Mind.nextTask([{ title: 'x', completed: true }], '2025-06-15'), null);
  assert.deepEqual(Mind.overdueTasks(list, '2025-06-15').map(t => t.id), ['2']);
  const { mind } = setup(); assert.match(mind.line('todoReminder', { t: 'Water the plants' }), /Water the plants/);
});

test('mind: only quotes enabled memories, transparently, and respects traits/style/emoji', () => {
  let t = 0;
  const { store, mind } = setup({ rng: () => 0.01 });
  store.memories.add({ category: 'goals', text: 'finish my thesis' });
  const first = mind.memoryLine('supportive'); assert.match(first, /finish my thesis/);
  assert.equal(mind.memoryLine('supportive'), null, 'cooldown: not twice in a row');
  const off = setup({ rng: () => 0.01 }); off.store.memories.add({ category: 'goals', text: 'secret' }); off.store.memories.setCategory('goals', false);
  assert.equal(off.mind.memoryLine('supportive'), null, 'disabled category is never used');
  assert.equal(setup().mind.memoryLine('supportive'), null, 'no memories → nothing invented');
  assert.equal(Mind.styleText('Hewwooo! hehe 🎧', 'natural', false), 'Hello! haha');
  assert.equal(Mind.styleText('Yay!!', 'calm', true), 'Yay.');
  const dramatic = setup(); dramatic.store.patch('personality', { trait: 'dramatic' });
  const lines = new Set(); for (let i = 0; i < 40; i++) lines.add(dramatic.mind.line('todoDone'));
  assert.ok([...lines].some(l => /DONE|crowd/.test(l)), 'personality changes the wording');
  const dates = Mind.datedMemories([{ date: '2025-06-15', text: 'a' }, { date: '2020-06-16', yearly: true, text: 'b' }, { date: '2025-07-01', text: 'c' }], at(10));
  assert.deepEqual(dates.map(d => d.when), ['today', 'tomorrow']);
});

/* ------------------------------------------------------------- director */
test('music: starting puts headphones on and dances; pausing stops dancing; ending removes headphones', () => {
  const { store, director, performed } = setup();
  director.handle(ev('music', 'started'));
  assert.equal(store.runtime.music, true); assert.equal(store.look().overlay.ears, 'headphones');
  assert.ok(performed.some(r => ['happy', 'excited'].includes(r.mood) && r.fx.includes('note')), 'happy/excited with a music bubble effect');
  director.handle(ev('music', 'paused'));
  assert.equal(store.runtime.music, false); assert.ok(performed.some(r => r.anim === 'stop'), 'dancing stops');
  director.handle(ev('music', 'resumed')); assert.equal(store.runtime.music, true);
  director.handle(ev('music', 'trackChanged')); assert.ok(performed.at(-1).mood === 'excited');
  director.handle(ev('music', 'ended')); assert.equal(store.runtime.music, false); assert.equal(store.look().overlay.ears, undefined);
  director.stop();
});

test('music: a user-chosen accessory is never overridden by the headphones overlay', () => {
  const { store, director } = setup(); store.setItem('ears', 'earmuffs');
  director.handle(ev('music', 'started'));
  assert.equal(Art.resolveItems(store.look()).ears, 'earmuffs');
  director.stop();
});

test('to-do: opening shows a reminder for the real next task, and never invents one', () => {
  const todos = [{ id: 'a', title: 'Email Sam', due: '2025-06-15', completed: false }, { id: 'b', title: 'Old thing', completed: true }];
  const on = setup({ todos }); on.director.handle(ev('todo', 'opened'));
  assert.ok(on.performed.length === 1 && /Email Sam/.test(on.performed[0].say), 'real task title is used: ' + on.performed[0]?.say);
  const none = setup({ todos: [] }); none.director.handle(ev('todo', 'opened'));
  assert.ok(none.performed.every(r => !/\u201c/.test(r.say || '')), 'no quoted task from an empty list');
  const unavailable = setup({ todos: null }); unavailable.director.handle(ev('todo', 'opened')); assert.equal(unavailable.performed.length, 0, 'unavailable data → silence');
  const off = setup({ todos, settings: { reminders: false } }); off.director.handle(ev('todo', 'opened')); assert.equal(off.performed.length, 0, 'reminders can be switched off');
  const again = setup({ todos }); again.director.handle(ev('todo', 'opened')); again.director.handle(ev('todo', 'opened'));
  assert.equal(again.performed.length, 1, 'not repeated within the cooldown');
});

test('to-do: completing a task celebrates; overdue tasks get a playful nudge, at most once per day', () => {
  const todos = [{ id: 'a', title: 'Pending', completed: false }];
  const s = setup({ todos }); s.director.handle(ev('todo', 'completed', { title: 'X' }));
  assert.equal(s.performed[0].mood, 'excited'); assert.ok(s.performed[0].fx.includes('star'));
  const o = setup(); o.director.handle(ev('todo', 'overdue', { count: 1, title: 'Taxes' })); o.director.handle(ev('todo', 'overdue', { count: 1, title: 'Taxes' }));
  assert.equal(o.performed.length, 1); assert.match(o.performed[0].say, /Taxes/); assert.ok(['sassy', 'angry'].includes(o.performed[0].mood));
  assert.equal(/stupid|lazy|hate|disappoint/i.test(Object.values(Mind.POOLS.todoOverdue).flat().join(' ')), false, 'never hostile');
  // repeated ignoring escalates to the cute 💢 mood, never beyond it
  const e = setup(); e.store.setRuntimeSaved('overdueTeases', 2); e.director.handle(ev('todo', 'overdue', { count: 3 }));
  assert.equal(e.performed[0].mood, 'angry'); assert.ok(e.performed[0].fx.includes('anger'));
});

test('quiet hours, disabled reactions/sources and sleeping all suppress interruptions', () => {
  const quiet = setup({ hour: 23, todos: [{ id: 'a', title: 'T' }] }); quiet.store.patch('settings', { quiet: { on: true, from: '22:00', to: '07:00' } });
  quiet.director.handle(ev('todo', 'opened')); quiet.director.handle(ev('todo', 'overdue', { count: 1 })); quiet.director.handle(ev('settings', 'changed'));
  assert.equal(quiet.performed.filter(r => r.say).length, 0, 'no bubbles in quiet hours');
  quiet.director.handle(ev('music', 'started')); assert.equal(quiet.store.runtime.music, true, 'state still tracks reality');
  assert.ok(quiet.performed.every(r => r.anim !== 'a-dance'));
  const off = setup(); off.store.setSetting('reactions', false); off.director.handle(ev('music', 'started')); assert.equal(off.store.runtime.music, false);
  const src = setup(); src.store.setSource('music', false); src.director.handle(ev('music', 'started')); assert.equal(src.store.runtime.music, false);
  const sleeping = setup(); sleeping.store.setPresence('sleeping', 'home'); sleeping.director.handle(ev('todo', 'completed')); assert.equal(sleeping.performed.length, 0, 'she stays asleep');
  const focus = setup({ todos: [{ id: 'a', title: 'T' }] }); const d2 = Director.create({ store: focus.store, mind: focus.mind, bus: { subscribe() { return () => {}; } }, Brain, todos: () => [{ id: 'a', title: 'T' }], env: { hidden: () => false, blocked: () => false, focus: () => true } });
  directors.push(d2); const got = []; focus.store.onPerform(r => got.push(r)); d2.handle(ev('todo', 'opened')); assert.equal(got.filter(r => r.say).length, 0, 'Focus mode keeps her quiet');
});

test('other apps: real events trigger reactions; interfaces for missing apps stay silent until used', () => {
  const s = setup();
  s.director.handle(ev('game', 'won', { score: 20 })); assert.equal(s.performed.at(-1).mood, 'excited');
  s.director.handle(ev('clock', 'alarm')); assert.equal(s.performed.at(-1).mood, 'surprised');
  s.director.handle(ev('calendar', 'upcoming', { title: 'Dentist' })); assert.match(s.performed.at(-1).say, /Dentist/);
  const n = s.performed.length; s.director.handle(ev('calendar', 'upcoming', {})); assert.equal(s.performed.length, n, 'no title → nothing fabricated');
  s.director.handle(ev('weather', 'updated', { condition: 'Rain', tempC: 12 })); assert.equal(s.store.look().overlay.neck, 'scarf');
  s.director.handle(ev('battery', 'status', { state: 'low', level: 10 })); assert.equal(s.store.runtime.lowPower, true); assert.equal(s.performed.at(-1).mood, 'sleepy');
  s.director.handle(ev('system', 'focusChanged', { on: true })); assert.equal(s.store.runtime.focus, true);
});

test('interactions go through the shared brain and show the chosen personality', () => {
  const s = setup(); s.store.patch('personality', { trait: 'calm' });
  const r = s.director.interact('pet', 'home'); assert.equal(r.mood, 'love'); assert.ok(s.store.get().history.some(h => h.kind === 'you'));
  assert.ok(s.performed.length >= 1); const d = s.director.dailyMessage(); assert.ok(d.text && d.cta);
});

/* ------------------------------------------------------------------ art */
test('art: default colours reproduce the original character exactly; custom colours derive a full palette', () => {
  const v = Art.themeVars({}); assert.equal(v.b1, '#ffdce2'); assert.equal(v.b0, '#fff2f3'); assert.equal(v.s0, '#fbb7c6'); assert.equal(v.eyes, '#4a2a24');
  const c = Art.themeVars({ primary: '#cfe3ff', eyes: 'nope' }); assert.equal(c.b1, '#cfe3ff'); assert.match(c.b0, /^#[0-9a-f]{6}$/); assert.equal(c.eyes, '#4a2a24', 'invalid colour falls back');
  const svg = Art.svg({ uid: 'x1' }); assert.ok(svg.includes('id="x1-g-body"') && svg.includes('url(#x1-g-body)') && !svg.includes('sc-g-body'), 'unique ids per instance');
  assert.equal((svg.match(/class="sc-body"/g) || []).length, 1, 'one body, identity preserved');
  for (const e of Art.STUDIO_EXPRESSIONS) { assert.ok(Art.EXPRESSIONS.includes(Art.EXPRESSION_META[e].expr), e); }
  assert.equal(Art.STUDIO_EXPRESSIONS.length, 12);
  const css = readFileSync('web/css/companion.css', 'utf8'); for (const e of Art.STUDIO_EXPRESSIONS) assert.ok(css.includes(`data-expr="${e}"`), 'css covers ' + e);
});

test('art: modular wardrobe — every category has items, registerAccessory extends it', () => {
  for (const c of ['head', 'face', 'neck', 'outfit', 'ears', 'bow']) assert.ok(Art.listAccessories(c).length >= 2, c);
  for (const id of ['headphones']) assert.ok(Art.hasAccessory('ears', id));
  for (const id of ['beanie', 'crown']) assert.ok(Art.hasAccessory('head', id));
  assert.ok(Art.registerAccessory('head', 'test-hat', { label: 'Test', parts: { head: () => '<circle r="1"/>' } })); assert.ok(Art.hasAccessory('head', 'test-hat'));
  assert.equal(Art.registerAccessory('nope', 'x', { parts: {} }), false);
  assert.equal(Art.resolveItems({ items: { head: 'does-not-exist' } }).head, 'none', 'unknown ids degrade gracefully');
});

/* ------------------------------------------------------------------ bus */
test('bus: wildcard subscriptions, sanitised details, isolation from failing listeners', () => {
  const got = []; const off = Bus.subscribe('probe.*', e => got.push(e.name)); Bus.subscribe('probe.boom', () => { throw new Error('x'); });
  const e = Bus.publish('probe', 'boom', { title: 'a'.repeat(500), nested: { secret: 1 }, n: 3 });
  assert.equal(e.detail.title.length, 120); assert.equal('nested' in e.detail, false); assert.equal(e.detail.n, 3);
  Bus.publish('probe', 'two'); assert.deepEqual(got, ['probe.boom', 'probe.two']); off(); Bus.publish('probe', 'three'); assert.equal(got.length, 2);
  assert.equal(Bus.publish('', 'x'), null);
  assert.ok(Bus.sources().some(s => s.source === 'probe' && s.count === 3));
});

test('bus: watchAudio turns play/pause/track change/end into music events', async () => {
  const audio = new EventTarget(); audio.paused = true; audio.ended = false; let title = 'A';
  const seen = []; const off = Bus.subscribe('music.*', e => seen.push(e.type));
  Bus.watchAudio(audio, () => ({ title }), 'music');
  const play = () => { audio.paused = false; audio.ended = false; audio.dispatchEvent(new Event('playing')); };
  play(); assert.deepEqual(seen, ['started']);
  title = 'B'; play(); assert.deepEqual(seen, ['started', 'trackChanged']);
  audio.paused = true; audio.dispatchEvent(new Event('pause')); await new Promise(r => setTimeout(r, 450)); assert.equal(seen.at(-1), 'paused');
  title = 'B'; play(); assert.equal(seen.at(-1), 'resumed');
  audio.paused = true; audio.ended = true; audio.dispatchEvent(new Event('pause')); audio.dispatchEvent(new Event('ended'));
  await new Promise(r => setTimeout(r, 1750)); assert.equal(seen.at(-1), 'ended');
  off();
});

/* ---------------------------------------------------------- integration */
const active = new Set(); afterEach(() => { directors.splice(0).forEach(d => d.stop()); for (const d of active) { try { d.window.ShytphoneCompanion?.destroy(); } catch (_) {} d.window.close(); active.delete(d); } });
function boot(storage = {}) {
  const errors = []; const vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(e.message));
  const html = readFileSync('web/index.html', 'utf8');
  const dom = new JSDOM(html, { url: 'https://shytphone.test/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc }); active.add(dom);
  const w = dom.window; for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
  w.Telegram = { WebApp: { initDataUnsafe: { user: { id: 123 } }, ready() {}, expand() {}, BackButton: { show() {}, hide() {}, onClick() {} }, showAlert() {}, Serverless: { call: (n, i, cb) => cb(null, { ok: true }) } } };
  w.confirm = () => true; w.alert = () => {}; w.prompt = () => null;
  for (const [, src] of html.matchAll(/<script src="(\/js\/[^"]+)"/g)) w.eval(readFileSync('web' + src, 'utf8'));
  return { w, d: w.document, errors };
}
const RKEY = 'shytphone:user:123:shytphone-rumi-v1';

test('launcher: Rumi’s Home is a real app that opens, navigates and closes without errors', () => {
  const { w, d, errors } = boot();
  const icon = d.querySelector('[data-open="rumi"]'); assert.ok(icon, 'icon in the launcher'); assert.equal(icon.textContent.trim(), 'Rumi');
  assert.ok(w.ShytphoneLauncher.apps().some(a => a.route === 'rumi'), 'registered with the app registry (Shyt Store)');
  icon.click(); const view = d.getElementById('rumiView'); assert.equal(view.classList.contains('hidden'), false);
  assert.ok(view.querySelector('.sc-art'), 'animated character is rendered'); assert.ok(view.querySelector('.rm-greet'));
  assert.deepEqual([...view.querySelectorAll('.rm-home-nav [data-go]')].map(b => b.dataset.go), ['play', 'customize', 'memories', 'activities', 'settings']);
  for (const s of ['play', 'customize', 'memories', 'activities', 'settings']) { view.querySelector(`[data-go="${s}"]`).click(); assert.ok(view.querySelector('.rm-title h2').textContent.length); d.getElementById('navBack').click(); }
  assert.match(view.querySelector('.rm-title h2').textContent, /Rumi’s Home/);
  d.getElementById('navHome').click(); assert.equal(view.classList.contains('hidden'), true);
  assert.equal(errors.length, 0, errors.join('; '));
});

test('customization persists and updates the floating companion immediately', () => {
  const a = boot(); const { w, d } = a;
  d.querySelector('[data-open="rumi"]').click(); d.querySelector('[data-go="customize"]').click();
  const name = d.querySelector('[data-id="name"]'); name.value = 'Mochi'; name.dispatchEvent(new w.Event('input', { bubbles: true }));
  d.querySelector('[data-id="userName"]').value = 'Alex'; d.querySelector('[data-id="userName"]').dispatchEvent(new w.Event('input', { bubbles: true }));
  d.querySelector('[data-trait="teasing"]').click();
  d.querySelector('[data-tab="look"]').click();
  const col = d.querySelector('[data-color="primary"]'); col.value = '#cfe3ff'; col.dispatchEvent(new w.Event('input', { bubbles: true }));
  d.querySelector('[data-cat="head"]').click(); d.querySelector('[data-item="beanie"]').click();
  assert.equal(w.ShytphoneRumi.get().appearance.items.head, 'none', 'live preview does not save yet');
  assert.match(d.querySelector('#rmPreview .sc-art').getAttribute('data-items'), /head:beanie/, 'preview shows the draft');
  assert.match(d.querySelector('#shy-companion .sc-art').getAttribute('data-items'), /head:none/);
  d.querySelector('[data-look-save]').click();
  assert.match(d.querySelector('#shy-companion .sc-art').getAttribute('data-items'), /head:beanie/, 'floating companion updated at once');
  assert.equal(d.querySelector('#shy-companion .sc-art').style.getPropertyValue('--rm-b1'), '#cfe3ff');
  w.ShytphoneRumi.flush();
  const b = boot({ [RKEY]: w.localStorage.getItem(RKEY) });
  assert.equal(b.w.ShytphoneRumi.displayName(), 'Mochi'); assert.equal(b.w.ShytphoneRumi.get().identity.userName, 'Alex'); assert.equal(b.w.ShytphoneRumi.get().personality.trait, 'teasing');
  assert.match(b.d.querySelector('#shy-companion .sc-art').getAttribute('data-items'), /head:beanie/, 'persists after reload');
  d.querySelector('[data-tab="look"]').click(); d.querySelector('[data-look-reset]').click(); d.querySelector('[data-look-save]').click();
  assert.equal(w.ShytphoneRumi.get().appearance.items.head, 'none', 'reset to default works');
});

test('memories: saving shows the indicator and Rumi uses only saved ones', () => {
  const { w, d } = boot(); d.querySelector('[data-open="rumi"]').click(); d.querySelector('[data-go="memories"]').click();
  const form = d.getElementById('rmMemForm'); form.elements.category.value = 'favorites'; form.elements.text.value = 'synthwave';
  form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(w.ShytphoneRumi.memories.list().length, 1); assert.match(d.querySelector('.rm-toast').textContent, /Saved/);
  assert.match(d.getElementById('rumiView').textContent, /synthwave/);
  d.querySelector('[data-mem-del]').click(); assert.equal(w.ShytphoneRumi.memories.list().length, 0);
});

test('real events reach Rumi: music, to-do completion and the floating companion', () => {
  const { w, d } = boot(); const T = w.ShytphoneTodos; assert.ok(T, 'task data is available from startup');
  const seen = []; w.ShytphoneActivity.subscribe('todo.*', e => seen.push(e.type));
  const t = T.create({ title: 'Write report' }); T.update(t.id, { completed: true });
  assert.ok(seen.includes('created') && seen.includes('completed'), 'To-Do publishes real events: ' + seen);
  w.ShytphoneActivity.publish('music', 'started', {});
  assert.match(d.querySelector('#shy-companion .sc-art').getAttribute('data-items'), /ears:headphones/);
  assert.ok(d.querySelector('#shy-companion .sc-actor').classList.contains('is-music'), 'rhythmic head-bob while playing');
  w.ShytphoneActivity.publish('music', 'paused', {});
  assert.equal(d.querySelector('#shy-companion .sc-actor').classList.contains('is-music'), false, 'stops when paused');
  d.querySelector('[data-open="todo"]').click();
  assert.ok(w.ShytphoneActivity.recent(30).some(e => e.source === 'todo' && e.type === 'opened'), 'opening To-Do publishes an event');
});

test('presence is shared: sleep from Home puts the floating companion to bed', () => {
  const { w, d } = boot(); d.querySelector('[data-open="rumi"]').click();
  d.querySelector('[data-presence="sleeping"]').click();
  assert.equal(w.ShytphoneRumi.get().presence.state, 'sleeping');
  d.getElementById('navHome').click();
  return new Promise(r => setTimeout(r, 300)).then(() => { assert.ok(d.querySelector('#shy-companion').classList.contains('is-busy') || w.ShytphoneCompanion.getState().sleeping, 'floating followed'); });
});

test('settings: switches persist and the old Settings → Companion card controls the same state', () => {
  const { w, d } = boot(); d.querySelector('[data-open="rumi"]').click(); d.querySelector('[data-go="settings"]').click();
  d.querySelector('[data-set="random"]').click(); d.querySelector('[data-seg="animation"][data-v="low"]').click(); d.querySelector('[data-set="quiet"]').click();
  const s = w.ShytphoneRumi.get().settings; assert.equal(s.random, false); assert.equal(s.animation, 'low'); assert.equal(s.quiet.on, true);
  assert.equal(d.getElementById('scRandom').getAttribute('aria-checked'), 'false', 'Settings app shows the same value');
  d.getElementById('scOpenHome').click(); assert.equal(d.getElementById('rumiView').classList.contains('hidden'), false);
  assert.ok(d.querySelector('#shy-companion .sc-art').parentElement);
});

test('integration points exist in the real apps (no simulated events)', () => {
  const app = readFileSync('web/js/app.js', 'utf8');
  for (const needle of ["publish('todo', 'completed'", "publish('todo', 'opened'", "publish('todo','overdue'", "publish('notes','saved'", "publish('gallery','viewed'", "publish('settings','changed'", "publish('app', 'opened'"]) assert.ok(app.includes(needle), needle);
  assert.ok(readFileSync('web/js/music.js', 'utf8').includes("watchAudio(audio"), 'Music publishes');
  assert.ok(readFileSync('web/js/music-v2.js', 'utf8').includes("watchAudio(audio"), 'Music v2 publishes');
  const shade = readFileSync('web/js/notification-shade.js', 'utf8'); assert.ok(shade.includes('focusChanged') && shade.includes('batterySaver'));
  assert.equal(/setInterval\([^)]*publish\('(music|clock|weather|calendar)/.test(app), false);
});


test('Rumi: daily check-in saves a real mood/note and Play & Chat has a working themed composer', async () => {
  const { w, d, errors } = boot();
  d.querySelector('[data-open="rumi"]').click();
  const checkin = d.querySelector('.rm-checkin-card [data-go="checkin"]');
  assert.ok(checkin, 'home has a dedicated daily check-in action');
  assert.match(checkin.textContent, /check in together/i);
  checkin.click();
  assert.ok(d.getElementById('rmCheckinForm'), 'opens the guided check-in, not the old one-tap daily challenge');
  d.querySelector('[data-checkin-mood="tired"]').click();
  d.getElementById('rmCheckinNote').value = 'A long day, need a little rest.';
  d.getElementById('rmCheckinForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  const saved = w.ShytphoneRumi.get().runtime.dailyCheckin;
  assert.equal(saved.mood, 'tired');
  assert.equal(saved.note, 'A long day, need a little rest.');
  assert.equal(saved.day, w.ShytphoneRumi.dayStr(new Date()));
  w.ShytphoneRumi.flush();
  const restored = boot({ [RKEY]: w.localStorage.getItem(RKEY) });
  assert.equal(restored.w.ShytphoneRumi.get().runtime.dailyCheckin.mood, 'tired', 'check-in survives a reload');
  assert.equal(restored.w.ShytphoneRumi.get().runtime.dailyCheckin.note, 'A long day, need a little rest.');
  assert.match(d.getElementById('rmBody').textContent, /check-in for today/i);
  d.querySelector('[data-rm-back]').click();
  d.querySelector('[data-go="play"]').click();
  assert.ok(d.getElementById('rmChatForm'), 'Play & Chat includes a message composer');
  assert.ok(d.querySelector('[data-chat-gallery]'), 'Gallery shortcut is visible in chat');
  const photo = d.getElementById('rmChatPhoto');
  assert.equal(photo.getAttribute('accept'), 'image/*');
  assert.equal(photo.getAttribute('capture'), 'environment', 'camera action requests the rear camera through the platform picker');
  const input = d.getElementById('rmChatInput'); input.value = 'I feel tired after work';
  input.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(d.querySelector('#rmStage .sc-art').dataset.expr, 'thinking', 'Rumi reacts while the user types');
  d.getElementById('rmChatForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(d.getElementById('rmChatMessages').textContent, /I feel tired after work/);
  assert.match(d.getElementById('rmChatMessages').textContent, /thinking/i);
  await new Promise(resolve => setTimeout(resolve, 950));
  assert.doesNotMatch(d.getElementById('rmChatMessages').textContent, /thinking/i);
  assert.ok(d.getElementById('rmChatMessages').querySelector('.rm-chat-msg.rumi'), 'Rumi replies in the conversation');
  assert.equal(errors.length, 0, errors.join('; '));
});
