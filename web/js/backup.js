/* Backup & restore for the Mini App (counterpart of Android's Sheesh Backup Engine).
 *
 * Android writes versioned `.sheeshbackup` archives to Downloads / Google Drive
 * from native code. A Mini App has neither, so this keeps the useful core:
 *   - one JSON file with everything stored on this device for the account
 *     (settings, Re-Focus data, Rumi, Records, local copies and caches),
 *   - optional AES-256-GCM encryption with a passphrase (PBKDF2-SHA256, WebCrypto),
 *   - delivery through the bot to the user's own chat (tg-compat.js), because
 *     Telegram WebViews cannot reliably save files,
 *   - restore from a file picked in the Mini App, validated before anything is written.
 * Notes, To-Do, Goals, Journal etc. already sync to the cloud account, so they are
 * restored by simply opening the app; the backup protects what lives only on the device.
 */
(() => {
  'use strict';
  const FORMAT = 'shytphone-backup', VERSION = 1, ITERATIONS = 210000, MAX_BYTES = 5 * 1024 * 1024;
  const uid = Number(window.Telegram?.WebApp?.initDataUnsafe?.user?.id) || 0;
  const SCOPE = uid > 0 ? 'shytphone:user:' + uid + ':' : 'shytphone:guest:';
  // Created lazily: some embedded test DOMs have no TextEncoder at load time.
  const enc = { encode: v => new TextEncoder().encode(v) }, dec = { decode: v => new TextDecoder().decode(v) };
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

  /** Everything under this account's scope, with the scope prefix removed. */
  function collect(storage = localStorage, scope = SCOPE) {
    const keys = {};
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(scope)) { const v = storage.getItem(k); if (typeof v === 'string') keys[k.slice(scope.length)] = v; }
    }
    return keys;
  }
  async function deriveKey(pass, salt, iterations) {
    const material = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function build(keys, pass) {
    const payload = { format: FORMAT, version: VERSION, app: 'Shytphone', createdAt: new Date().toISOString(), keyCount: Object.keys(keys).length, keys };
    if (!pass) return payload;
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pass, salt, ITERATIONS);
    const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(payload)));
    return { format: FORMAT, version: VERSION, encrypted: true, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(body)) };
  }
  /** Parse + validate. Throws a user-readable Error. Returns the plain payload. */
  async function open(text, pass) {
    if (text.length > MAX_BYTES * 2) throw new Error('This file is too large to be a Shytphone backup.');
    let file; try { file = JSON.parse(text); } catch (_) { throw new Error('This is not a Shytphone backup file.'); }
    if (file?.format !== FORMAT) throw new Error('This is not a Shytphone backup file.');
    if (Number(file.version) > VERSION) throw new Error('This backup was made by a newer version of Shytphone.');
    if (file.encrypted) {
      if (!pass) { const e = new Error('This backup is encrypted. Enter its passphrase.'); e.needsPass = true; throw e; }
      if (!Number.isSafeInteger(file.iterations) || file.iterations < 100000 || file.iterations > 2000000) throw new Error('Unsupported backup settings.');
      try {
        const key = await deriveKey(pass, unb64(file.salt), file.iterations);
        file = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.iv) }, key, unb64(file.data))));
      } catch (_) { throw new Error('Wrong passphrase, or the backup is damaged.'); }
      if (file?.format !== FORMAT) throw new Error('This is not a Shytphone backup file.');
    }
    const keys = file.keys;
    if (!keys || typeof keys !== 'object' || Array.isArray(keys)) throw new Error('The backup has no data.');
    let total = 0;
    for (const [k, v] of Object.entries(keys)) {
      if (!/^[\w.:-]{1,120}$/.test(k) || typeof v !== 'string') throw new Error('The backup contains an invalid entry.');
      total += k.length + v.length;
    }
    if (total > MAX_BYTES) throw new Error('The backup is larger than this device can restore.');
    return { createdAt: file.createdAt, keys };
  }
  function apply(keys, storage = localStorage, scope = SCOPE) {
    let n = 0;
    for (const [k, v] of Object.entries(keys)) { storage.setItem(scope + k, v); n++; }
    return n;
  }

  // ---- Settings UI ------------------------------------------------------------
  const $ = id => document.getElementById(id);
  const say = (text, kind) => { const s = $('backupStatus'); if (s) { s.textContent = text; s.dataset.kind = kind || 'info'; } };
  async function createBackup() {
    const pass = $('backupPass')?.value || '';
    if (pass && pass.length < 6) { say('Use a passphrase of at least 6 characters, or leave it empty.', 'error'); return; }
    try {
      say('Preparing backup…');
      const keys = collect();
      if (!Object.keys(keys).length) { say('There is nothing stored on this device yet.', 'error'); return; }
      const payload = await build(keys, pass);
      const stamp = new Date().toISOString().slice(0, 10);
      const r = await window.ShytphoneFiles.save('shytphone-backup-' + stamp + (pass ? '-encrypted' : '') + '.json', JSON.stringify(payload), 'application/json');
      say(r.method === 'telegram' ? 'Backup sent to your Telegram chat with the bot. Keep it somewhere safe' + (pass ? ' — and remember the passphrase.' : '.') : 'Backup saved to ' + r.where + '.', 'ok');
    } catch (error) { say(error?.message || 'Could not create the backup.', 'error'); }
  }
  async function restoreBackup() {
    try {
      const file = await window.ShytphoneFiles.pickFile('application/json,.json');
      if (!file) return;
      if (file.size > MAX_BYTES * 2) { say('This file is too large to be a Shytphone backup.', 'error'); return; }
      const text = await file.text();
      let opened;
      try { opened = await open(text, $('backupPass')?.value || ''); }
      catch (error) { say(error.message, 'error'); if (error.needsPass) $('backupPass')?.focus(); return; }
      const count = Object.keys(opened.keys).length;
      const when = opened.createdAt ? new Date(opened.createdAt).toLocaleString() : 'unknown date';
      const question = 'Restore ' + count + ' items from the backup made ' + when + '? Device data with the same names will be replaced.';
      const go = await new Promise(resolve => {
        const tg = window.Telegram?.WebApp;
        if (tg?.showConfirm) { try { tg.showConfirm(question, resolve); return; } catch (_) {} }
        resolve(window.confirm(question));
      });
      if (!go) { say('Restore cancelled. Nothing was changed.'); return; }
      apply(opened.keys);
      say('Restored ' + count + ' items. Reloading…', 'ok');
      setTimeout(() => location.reload(), 900);
    } catch (error) { say(error?.message || 'Could not restore the backup.', 'error'); }
  }
  $('backupCreate')?.addEventListener('click', createBackup);
  $('backupRestore')?.addEventListener('click', restoreBackup);

  window.ShytphoneBackup = { collect, build, open, apply, FORMAT, VERSION };
})();
