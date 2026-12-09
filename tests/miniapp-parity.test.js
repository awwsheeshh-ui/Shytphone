// Tests for the features ported from the Android app (Sheesh's Phone) to the Mini App.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const sandbox = (extra = {}) => { const ctx = { window: {}, TextEncoder, TextDecoder, URL, Blob, console, setInterval: () => 1, ...extra }; ctx.window.window = ctx.window; return ctx; };

// ---- PDF writer ----------------------------------------------------------------
const JPEG = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64'));
test('Toolbox PDF writer produces a structurally valid PDF with correct xref offsets', () => {
  const ctx = sandbox(); runInNewContext(read('web/js/toolbox-pdf.js'), ctx);
  const bytes = ctx.window.ToolboxPdf.buildPdf([
    { width: 595.28, height: 841.89, imageWidth: 1, imageHeight: 1, jpeg: JPEG },
    { width: 300, height: 200, imageWidth: 1, imageHeight: 1, jpeg: JPEG },
  ]);
  const text = Buffer.from(bytes).toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.match(text, /\/Count 2/);
  assert.match(text, /\/Filter \/DCTDecode/);
  const offsets = [...text.matchAll(/(\d{10}) 00000 n /g)].map(m => Number(m[1]));
  assert.equal(offsets.length, 8);
  offsets.forEach((off, i) => assert.ok(text.startsWith((i + 1) + ' 0 obj', off), 'object ' + (i + 1) + ' at its xref offset'));
  const startxref = Number(/startxref\n(\d+)/.exec(text)[1]);
  assert.ok(text.startsWith('xref', startxref));
  assert.throws(() => ctx.window.ToolboxPdf.buildPdf([]), /no pages/);
});

// ---- backup --------------------------------------------------------------------
test('Backup: collects only this account, round-trips, encrypts and rejects bad input', async () => {
  const ctx = sandbox({ crypto: globalThis.crypto, atob, btoa, localStorage: { length: 0 }, document: { getElementById: () => null } });
  ctx.window.Telegram = { WebApp: { initDataUnsafe: { user: { id: 42 } } } };
  runInNewContext(read('web/js/backup.js'), ctx);
  const B = ctx.window.ShytphoneBackup;
  const store = new Map([['shytphone:user:42:a', '1'], ['shytphone:user:42:b', '{"x":2}'], ['shytphone:user:7:secret', 'no'], ['other', 'x']]);
  const storage = { get length() { return store.size; }, key: i => [...store.keys()][i], getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const keys = B.collect(storage, 'shytphone:user:42:');
  assert.deepEqual(pj(keys), { a: '1', b: '{"x":2}' });

  const plain = await B.build(keys, '');
  assert.equal((await B.open(JSON.stringify(plain), '')).keys.b, '{"x":2}');

  const enc = await B.build(keys, 'correct horse');
  assert.equal(enc.encrypted, true);
  assert.ok(!JSON.stringify(enc).includes('{"x":2}'), 'ciphertext does not contain plaintext');
  await assert.rejects(B.open(JSON.stringify(enc), ''), e => e.needsPass === true);
  await assert.rejects(B.open(JSON.stringify(enc), 'wrong'), /Wrong passphrase/);
  assert.deepEqual(pj((await B.open(JSON.stringify(enc), 'correct horse')).keys), pj(keys));

  await assert.rejects(B.open('not json', ''), /not a Shytphone backup/);
  await assert.rejects(B.open(JSON.stringify({ format: 'other' }), ''), /not a Shytphone backup/);
  await assert.rejects(B.open(JSON.stringify({ format: 'shytphone-backup', version: 99, keys: {} }), ''), /newer version/);
  await assert.rejects(B.open(JSON.stringify({ format: 'shytphone-backup', version: 1, keys: { 'bad key!': 'x' } }), ''), /invalid entry/);
  await assert.rejects(B.open(JSON.stringify({ format: 'shytphone-backup', version: 1, keys: { k: 5 } }), ''), /invalid entry/);

  const target = new Map(); const out = { setItem: (k, v) => target.set(k, v) };
  assert.equal(B.apply({ a: '9' }, out, 'shytphone:user:42:'), 1);
  assert.equal(target.get('shytphone:user:42:a'), '9');
});

// ---- endpoints -----------------------------------------------------------------
function loadEndpoint(path, sdk, extraImports = {}) {
  const base64 = read('tgcloud/lib/base64.js').replace(/export function/g, 'function');
  const src = read(path).replace(/^import .*;\n/gm, '').replace('export default async function', 'async function endpoint');
  class EndpointError extends Error {}
  const ctx = { EndpointError, requireUser: async c => { if (!c?.initData?.user) throw new EndpointError('no user'); return c.initData.user.id; }, ...sdk, ...extraImports };
  return runInNewContext(base64 + '\n' + src + '\n;endpoint', ctx);
}
const pj = v => JSON.parse(JSON.stringify(v));
const b64 = bytes => Buffer.from(bytes).toString('base64');

test('send_file endpoint: sends only to the verified caller, validates size/name/rate', async () => {
  const sent = [];
  class InputFile { constructor(bytes, name, opts) { this.bytes = bytes; this.name = name; this.opts = opts; } }
  const endpoint = loadEndpoint('tgcloud/endpoints/send_file.js', { api: { sendDocument: async x => { sent.push(x); } }, InputFile });
  const ctx = { initData: { user: { id: 555 } } };
  const r = await endpoint({ name: '../evil/..\\x.pdf', mime: 'application/pdf', base64: b64([1, 2, 3, 4]), chat_id: 999 }, ctx);
  assert.deepEqual({ sent: r.sent, bytes: r.bytes }, { sent: true, bytes: 4 });
  assert.equal(sent[0].chat_id, 555, 'ignores a client supplied chat id');
  assert.ok(!/[\\/]/.test(sent[0].document.name), 'path separators stripped: ' + sent[0].document.name);
  assert.deepEqual([...sent[0].document.bytes], [1, 2, 3, 4]);
  await assert.rejects(endpoint({ name: 'a', base64: '' }, ctx), /empty or too large/);
  await assert.rejects(endpoint({ name: 'a', base64: 'A'.repeat(9 * 1024 * 1024) }, ctx), /too large/);
  await assert.rejects(endpoint({ name: 'a', base64: b64([1]) }, {}), /no user/);
  const odd = await endpoint({ name: 'x', mime: 'application/x-evil', base64: b64([1]) }, ctx);
  assert.equal(sent.at(-1).document.opts.type, 'application/octet-stream');
  assert.ok(odd.sent);
  await assert.rejects((async () => { for (let i = 0; i < 12; i++) await endpoint({ name: 'r', base64: b64([1]) }, ctx); })(), /Too many files/);
});

test('gallery_import endpoint: stores a validated photo for the caller only', async () => {
  const inserted = []; const posted = [];
  class InputFile { constructor(bytes, name, o) { this.bytes = bytes; this.name = name; this.o = o; } }
  const db = {
    $count: async () => 0,
    insert: () => ({ values: v => ({ onConflictDoUpdate: () => ({ returning: () => ({ run: async () => { inserted.push(v); return [{ id: 77 }]; } }) }) }) }),
  };
  const api = { sendPhoto: async x => { posted.push(x); return { message_id: 31, photo: [{ file_id: 'small', file_unique_id: 'u1' }, { file_id: 'big', file_unique_id: 'u2' }] }; } };
  const galleryItems = { userId: 'userId', channelId: 'c', messageId: 'm', fileUniqueId: 'f' };
  const endpoint = loadEndpoint('tgcloud/endpoints/gallery_import.js', { api, db, InputFile, galleryItems, eq: () => ({}), STORAGE_CHANNEL_ID: -100123, GALLERY_MAX_FILE_BYTES: 8 * 1024 * 1024 });
  const ctx = { initData: { user: { id: 9 } } };
  const r = await endpoint({ dataUrl: 'data:image/jpeg;base64,' + b64(JPEG), name: 'holiday [shytphone_user:1].JPG' }, ctx);
  assert.equal(r.id, 77);
  assert.equal(posted[0].chat_id, -100123);
  assert.equal(inserted[0].userId, 9);
  assert.equal(inserted[0].fileId, 'big');
  assert.equal(inserted[0].caption, 'holiday', 'extension and ownership-marker text removed');
  await assert.rejects(endpoint({ dataUrl: 'data:text/html;base64,AAAA' }, ctx), /JPEG, PNG or WebP/);
  await assert.rejects(endpoint({ dataUrl: 'data:image/png;base64,' }, ctx), /JPEG, PNG or WebP/);
});

// ---- Focus Guard -----------------------------------------------------------------
function guardEnv(config, usage = {}) {
  const dom = new JSDOM('<body></body>', { url: 'https://shytphone.test/', runScripts: 'outside-only' });
  const w = dom.window;
  w.Telegram = { WebApp: { initDataUnsafe: { user: { id: 1 } } } };
  const opened = [];
  w.ShytphoneOpenApp = r => opened.push(r);
  w.ShytphoneLauncher = { apps: () => [{ route: 'browser', title: 'Browser', installed: true }, { route: 'notes', title: 'Notes', installed: true }, { route: 'refocus', title: 'Re-Focus', installed: true }] };
  const day = new Date(); day.setHours(0, 0, 0, 0);
  w.localStorage.setItem('shytphone:user:1:shytphone-refocus-web-v1', JSON.stringify({ usage: { [day.getTime()]: usage } }));
  w.eval(read('web/js/refocus-web.js').replace('setInterval(', 'void ('));
  return { w, opened, plugin: w.ShytphoneRefocusWeb, guard: w.ShytphoneGuard, config };
}
test('Focus Guard: blocks guarded apps during a session, lets others and Re-Focus through', async () => {
  const { w, plugin, guard } = guardEnv();
  await plugin.setConfig({ config: { session: { active: true, endsAt: Date.now() + 60000, breakUntil: 0, strict: false, blocked: ['shytphone.browser'] }, schedules: [], limits: [] } });
  assert.equal(guard.check('notes'), true);
  assert.equal(guard.check('refocus'), true);
  assert.equal(guard.check('browser'), false);
  assert.ok(w.document.querySelector('.rf-guard'), 'guard card is shown');
  assert.match(w.document.querySelector('.rf-guard').textContent, /Browser is blocked/);
  w.document.querySelector('[data-g="close"]').click();
  assert.equal(w.document.querySelector('.rf-guard'), null);
  // a break lifts the block
  await plugin.setConfig({ config: { session: { active: true, endsAt: Date.now() + 60000, breakUntil: Date.now() + 30000, blocked: ['shytphone.browser'] }, schedules: [], limits: [] } });
  assert.equal(guard.check('browser'), true);
});
test('Focus Guard: schedules (incl. overnight) and daily limits', async () => {
  const { guard, plugin } = guardEnv({}, { 'shytphone.browser': 40 * 60000 });
  const at = (h, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime(); };
  const iso = ts => ((new Date(ts).getDay() + 6) % 7) + 1;
  const all = [1, 2, 3, 4, 5, 6, 7];
  assert.equal(guard._scheduleBlocking({ enabled: true, days: all, from: 9 * 60, to: 17 * 60 }, at(10)), true);
  assert.equal(guard._scheduleBlocking({ enabled: true, days: all, from: 9 * 60, to: 17 * 60 }, at(18)), false);
  assert.equal(guard._scheduleBlocking({ enabled: true, days: all, from: 22 * 60, to: 6 * 60 }, at(23)), true);
  assert.equal(guard._scheduleBlocking({ enabled: true, days: all, from: 22 * 60, to: 6 * 60 }, at(5)), true);
  assert.equal(guard._scheduleBlocking({ enabled: true, days: all, from: 22 * 60, to: 6 * 60 }, at(12)), false);
  assert.equal(guard._scheduleBlocking({ enabled: false, days: all, from: 0, to: 1439 }, at(12)), false);
  assert.equal(guard._scheduleBlocking({ enabled: true, days: all, from: 0, to: 1439, pausedUntil: at(12) + 1000 }, at(12)), false);
  assert.equal(guard._scheduleBlocking({ enabled: true, days: all.filter(d => d !== iso(at(12))), from: 0, to: 1439 }, at(12)), false);
  await plugin.setConfig({ config: { session: { active: false }, schedules: [], limits: [{ pkg: 'shytphone.browser', limitMs: 30 * 60000, strict: true }, { pkg: 'shytphone.notes', limitMs: 30 * 60000 }] } });
  assert.equal(guard.blockedReason('shytphone.browser')?.kind, 'limit');
  assert.equal(guard.blockedReason('shytphone.notes'), null, 'under its limit');
});
test('Focus Guard plugin contract: status, apps and usage', async () => {
  const { plugin } = guardEnv({}, { 'shytphone.notes': 5000 });
  const st = await plugin.getStatus();
  assert.equal(st.accessibility, true); assert.equal(st.web, true); assert.equal(st.deviceAdmin, false);
  const apps = (await plugin.getApps()).apps.map(a => a.pkg);
  assert.deepEqual(apps.sort(), ['shytphone.browser', 'shytphone.notes']);
  const usage = await plugin.getUsage({ start: Date.now() - 1000, end: Date.now() });
  assert.equal(usage.granted, true);
  assert.equal(usage.days.at(-1).apps['shytphone.notes'], 5000);
});

// ---- wiring ----------------------------------------------------------------------
test('Mini App wiring: new apps are on the home grid, routed, and Settings are grouped', () => {
  const html = read('web/index.html'), app = read('web/js/app.js');
  for (const route of ['journal2', 'toolbox', 'refocus']) {
    assert.ok(html.includes('data-open="' + route + '"'), route + ' icon');
    assert.ok(app.includes("name === '" + route + "'"), route + ' route');
  }
  for (const id of ['journal2View', 'toolboxView', 'refocusView']) assert.ok(html.includes('id="' + id + '"'), id);
  assert.ok(html.includes('/css/journal2.css') && html.includes('/js/journal2.js'));
  assert.ok(html.includes('id="backupCreate"') && html.includes('id="backupRestore"'));
  const dom = new JSDOM(html, { url: 'https://shytphone.test/', runScripts: 'outside-only' });
  const d = dom.window.document;
  d.defaultView.eval(app.slice(app.indexOf('function organizeSettingsSections'), app.indexOf('window.ShytphoneOrganizeSettings')));
  d.defaultView.eval('organizeSettingsSections()');
  const groups = [...d.querySelectorAll('#settingsView .settings-group > summary')].map(s => s.textContent);
  assert.deepEqual(groups, ['Appearance', 'Companion', 'Backup & restore']);
  for (const id of ['themeToggle', 'navAutoHideToggle', 'scEnabled', 'backupCreate']) assert.ok(d.querySelector('#settingsView .settings-group #' + id), id + ' kept inside a group');
  d.defaultView.eval('organizeSettingsSections()'); // idempotent
  assert.equal(d.querySelectorAll('#settingsView .settings-group').length, 3);
});
test('Mini App wiring: every ported script exists and is loaded once', () => {
  const html = read('web/index.html');
  for (const f of ['tg-compat', 'backup', 'toolbox-pdf', 'toolbox', 'journal2-assets', 'journal2', 'journal2-editor', 'refocus-web', 'refocus', 'gallery-pro']) {
    assert.equal((html.match(new RegExp('src="/js/' + f + '\\.js"', 'g')) || []).length, 1, f);
    assert.ok(read('web/js/' + f + '.js').length > 100, f);
  }
  assert.ok(read('tgcloud/lib/preferences.js').includes('shytphone-gallery-pro-v1'));
  assert.ok(read('web/js/preferences.js').includes('shytphone-gallery-pro-v1'));
});
