import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Toolbox home exposes only the three supported file tools and no crop tool', () => {
  const html = read('../web/index.html');
  for (const tool of ['pdf', 'resize', 'compress']) {
    assert.match(html, new RegExp('data-toolbox-tool="' + tool + '"'));
  }
  assert.equal((html.match(/data-toolbox-tool=/g) || []).length, 3);
  assert.doesNotMatch(html, /Image Cropper|data-toolbox-tool="crop"|tbCropBox/);
  const app = read('../web/js/toolbox.js');
  assert.doesNotMatch(app, /crop|cropped/i);
});

test('Toolbox home is a tool-only screen and selecting a tool opens the file workflow', () => {
  const html = read('../web/index.html');
  const app = read('../web/js/app.js');
  const toolbox = read('../web/js/toolbox.js');
  assert.match(html, /data-open="toolbox"/);
  assert.match(html, /id="toolboxView"/);
  assert.match(html, /id="toolboxHome"/);
  assert.match(html, /id="toolboxWork"/);
  assert.match(html, /id="tbChoose"/);
  assert.match(app, /name === 'toolbox'/);
  assert.match(app, /toolboxView/);
  assert.match(toolbox, /function openTool\(id\)/);
  assert.match(toolbox, /fileInput\.accept = tools\[id\]\.accept/);
});

test('Toolbox delivers files through the bot instead of Android Downloads', () => {
  const app = read('../web/js/toolbox.js');
  const html = read('../web/index.html');
  assert.match(app, /ShytphoneFiles\.save/);
  assert.match(app, /ToolboxPdf\.compressPdf/);
  assert.doesNotMatch(app, /only available in the installed Android app|Android app/i);
  assert.ok(html.indexOf('/js/tg-compat.js') < html.indexOf('/js/toolbox.js'));
  assert.ok(html.indexOf('/js/toolbox-pdf.js') < html.indexOf('/js/toolbox.js'));
});
