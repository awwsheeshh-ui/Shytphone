import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('web/index.html');
const app = read('web/js/app.js');

test('Notes Pro has its own launcher tile, view, stylesheet and scripts in dependency order', () => {
  assert.match(html, /data-open="notesPro"[^>]*data-launcher-id="app:notesPro"/);
  assert.match(html, /<section class="app-view hidden np-app" id="notesProView"/);
  assert.match(html, /<link rel="stylesheet" href="\/css\/notes-pro\.css">/);
  const core = html.indexOf('/js/notes-pro-core.js'), doodle = html.indexOf('/js/notes-pro-doodle.js'), main = html.indexOf('/js/notes-pro.js"');
  assert.ok(core > 0 && core < doodle && doodle < main, 'core, doodle, then the app');
  for (const f of ['web/js/notes-pro-core.js', 'web/js/notes-pro-doodle.js', 'web/js/notes-pro.js', 'web/css/notes-pro.css', 'web/assets/logos/notes-pro.svg']) assert.ok(fs.existsSync(f), f);
});

test('the classic Notes app is untouched and still on the home grid', () => {
  assert.match(html, /data-open="notes"/);
  assert.match(html, /id="notesView"/);
});

test('app.js opens, closes and back-navigates Notes Pro like the other apps', () => {
  assert.match(app, /const notesProView = document\.getElementById\('notesProView'\)/);
  assert.match(app, /if \(name === 'notesPro'\) \{ notesProView\?\.classList\.remove\('hidden'\); try \{ window\.ShytphoneNotesPro\?\.open\(\); \}/);
  assert.match(app, /notesProView && !notesProView\.classList\.contains\('hidden'\) && window\.ShytphoneNotesPro\?\.back\?\.\(\)/);
  assert.match(app, /window\.ShytphoneNotesPro\?\.close\?\.\(\)/);
  assert.equal((app.match(/notesProView/g) || []).length >= 5, true, 'view lists, open, close and back include Notes Pro');
});

test('the notification shade routes Notes Pro notifications to the app', () => {
  const shade = read('web/js/notification-shade.js');
  assert.match(shade, /'Notes Pro':\{icon:'▤',route:'notesPro'\}/);
});

test('the Shyt Store lists Notes Pro with its own icon and copy', () => {
  assert.match(app, /notesPro:'<path d="M6 3h8l5 5v13H6z"\/>/);
  assert.match(app, /notesPro:\{category:'Productivity',tone:\['#ffd65a','#f0a21b'\],badge:'New'/);
});

test('storage keys sit under the account-scoped Notes Pro prefix', () => {
  const js = read('web/js/notes-pro.js');
  assert.match(js, /'shytphone-notes-pro\.store'/);
  assert.match(js, /'shytphone-notes-pro\.media\.'/);
  assert.match(js, /SCOPE = uid0 > 0 \? 'shytphone:user:' \+ uid0 \+ ':' : 'shytphone:guest:'/);
});

test('the app syncs through the notes_pro TGCloud endpoint', () => {
  const js = read('web/js/notes-pro.js');
  assert.match(js, /tg\.Serverless\.call\('notes_pro', payload,/);
  assert.match(js, /action: 'load'/);
  assert.match(js, /action: 'save', store: snapshot, expectedUpdatedAt: SYNC\.version/);
  assert.match(js, /localStorage\.removeItem\(DKEY\)/);
  const schema = read('tgcloud/schema.js');
  assert.match(schema, /export const userNotesPro = table\('user_notes_pro', \{/);
  const endpoint = read('tgcloud/endpoints/notes_pro.js');
  assert.match(endpoint, /import \{ userNotesPro \} from '\.\.\/schema\.js'/);
  assert.match(endpoint, /saveLegacy\(userNotesPro, 'data', userId,/);
  assert.match(endpoint, /action === 'load'/);
  assert.match(endpoint, /action === 'save'/);
});

test('no remote code, no eval, no AI services', () => {
  for (const f of ['web/js/notes-pro-core.js', 'web/js/notes-pro-doodle.js', 'web/js/notes-pro.js']) {
    const s = read(f);
    assert.equal(/raw\.githubusercontent\.com|\beval\s*\(|new\s+Function\s*\(/.test(s), false, f);
    assert.equal(/api\.anthropic|openai|generativelanguage/i.test(s), false, f);
  }
});

test('every reference-video tap target exists in the interface', () => {
  const js = read('web/js/notes-pro.js');
  for (const label of ['All notes', 'Favourites', 'Audio summaries', 'Turn on Auto sync for Notes to keep your notes secure.', 'Dismiss', 'Turn on', 'Recently used', 'Format', 'Skins', 'Set reminder', 'Add to Home screen', 'Cloud sync for Notes', 'Manage notifications', 'Slash commands', 'Version number', 'About Notes', 'Privacy', 'Spreadsheet', 'Scan documents', 'Doodle', 'Find', 'System font']) {
    assert.ok(js.includes(label), 'missing "' + label + '"');
  }
  const d = read('web/js/notes-pro-doodle.js');
  for (const label of ['Ballpoint', 'Erase all drawings?', 'Tip sharpness', 'Pressure sensitivity', 'Straight line', 'Stroke<br>eraser', 'Precise<br>eraser', 'Drag to select a rectangular area', 'Trace the region you want to capture', 'Insert', 'Take photo']) {
    assert.ok(d.includes(label), 'missing "' + label + '"');
  }
});
