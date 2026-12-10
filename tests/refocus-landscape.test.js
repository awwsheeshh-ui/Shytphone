import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('web/css/app.css', 'utf8');
const refocus = readFileSync('web/css/refocus.css', 'utf8');

test('phone and tablet layouts use responsive dp-sized device canvases', () => {
  assert.match(app, /\.device\{width:100%;max-width:430px/);
  assert.match(app, /@media \(min-width:600px\) and \(orientation:portrait\)/);
  assert.match(app, /@media \(orientation:landscape\) and \(min-width:600px\)/);
  assert.match(app, /max-width:1120px/);
});

test('Re-Focus has a dedicated two-column landscape home layout', () => {
  assert.match(refocus, /#refocusView:has\(\.rf-homehead\)\{[\s\S]*?grid-template-columns:minmax\(0,1\.12fr\) minmax\(260px,\.88fr\)/);
  assert.match(refocus, /#refocusView \.rf-ctawrap\{grid-column:2;grid-row:2/);
  assert.match(refocus, /#refocusView \.rf-nav\{grid-column:1\/-1;grid-row:3/);
});

test('Re-Focus focus session, stamp editor and camera reflow in landscape', () => {
  assert.match(refocus, /#refocusView \.rf-stage\{[\s\S]*?grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
  assert.match(refocus, /#refocusView \.rf-edbody\{grid-column:1;grid-row:2/);
  assert.match(refocus, /#refocusView \.rf-frame\{width:auto;height:68%;aspect-ratio:380\/260/);
});
