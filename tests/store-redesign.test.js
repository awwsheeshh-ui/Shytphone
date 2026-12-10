import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('web/index.html', 'utf8');
const app = readFileSync('web/js/app.js', 'utf8');
const css = readFileSync('web/css/store-redesign.css', 'utf8');

test('ShytStore loads its dedicated redesign stylesheet and retains app hooks', () => {
  assert.match(html, /\/css\/store-redesign\.css/);
  for (const id of ['appStoreView', 'storeCategories', 'storeFeatured', 'storeList', 'storeDetail', 'storeSearch']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing store hook: ' + id);
  }
  for (const nav of ['home', 'apps', 'search', 'you']) assert.ok(html.includes('data-store-nav="' + nav + '"'));
});

test('app details expose both install destinations without faking an Android APK', () => {
  assert.match(app, /Install in Sheesh\\?'s phone/);
  assert.match(app, /Install on your phone \(Android\)/);
  assert.match(app, /a\.androidApkUrl\|\|a\.androidUrl\|\|a\.apkUrl/);
  assert.match(app, /Android APK is not published for this app yet/);
  assert.match(app, /u\.protocol==='https:'/);
  assert.match(app, /data-store-android/);
});

test('the detail view is opaque and isolated above the store screen', () => {
  assert.match(css, /#appStoreView \.store-detail\{[^}]*background:var\(--st-bg\)!important/s);
  assert.match(css, /#appStoreView\.is-detail \.store-scroll/);
  assert.match(css, /isolation:isolate/);
  assert.match(css, /safe-area-inset-bottom/);
});

test('existing in-phone install, remove, and uninstall actions remain wired', () => {
  assert.match(app, /ShytphoneLauncher\?\.install\(a\.id\)/);
  assert.match(app, /ShytphoneLauncher\?\.remove\(remove\.dataset\.storeRemove\)/);
  assert.match(app, /ShytphoneLauncher\?\.uninstall\(uninstall\.dataset\.storeUninstall\)/);
});
