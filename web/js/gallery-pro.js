/* Gallery Pro · favourites, albums, import and send-to-chat for the Mini App.
 *
 * Ported from Sheesh's Phone (Android). Differences that come from running
 * inside Telegram instead of a native shell:
 *   - Photos live in the Telegram storage channel (not on the phone), so the
 *     Android "Select photos with SAF" import becomes <input type=file> ->
 *     downscale in the page -> `gallery_import` endpoint -> stored by the bot.
 *   - Android's share sheet is not available, so "Send" delivers the selected
 *     photos to the user's own chat through the bot (`send_file`), where they
 *     can be saved or forwarded. navigator.share is used when it can share files.
 *   - prompt() is unreliable in Telegram WebViews, so album names use an
 *     in-page dialog.
 *   - Favourites and albums are stored by gallery item id, per account, and
 *     synced across devices with the other launcher preferences.
 */
(() => {
  'use strict';
  const uid = Number(window.Telegram?.WebApp?.initDataUnsafe?.user?.id) || 0;
  const KEY = (uid > 0 ? 'shytphone:user:' + uid + ':' : 'shytphone:guest:') + 'shytphone-gallery-pro-v1';
  const MAX_EDGE = 2560, MAX_SEND = 6;
  let data = { fav: [], albums: [], map: {} };
  let filter = 'all'; // 'all' | 'fav' | albumId
  let importing = false;

  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '{}');
      data = {
        fav: Array.isArray(v.fav) ? v.fav.map(String).slice(0, 2000) : [],
        albums: Array.isArray(v.albums) ? v.albums.filter(a => a && typeof a.id === 'string' && typeof a.name === 'string').slice(0, 30) : [],
        map: v.map && typeof v.map === 'object' && !Array.isArray(v.map) ? v.map : {},
      };
    } catch (_) {}
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) {}
    try { window.ShytphonePreferences?.changed?.('shytphone-gallery-pro-v1'); } catch (_) {}
  }
  load();
  const G = () => window.ShytphoneGallery;
  const isFav = id => data.fav.includes(String(id));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const newId = () => 'alb_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---- filtering / decorating -------------------------------------------------
  function filterItems(items) {
    if (filter === 'fav') return items.filter(i => isFav(i.id));
    if (filter !== 'all') return items.filter(i => data.map[String(i.id)] === filter);
    return items;
  }
  function decorate() {
    document.querySelectorAll('#galleryGrid .gallery-item').forEach(card => {
      if (isFav(card.dataset.galleryId) && !card.querySelector('.gp-heart')) card.appendChild(el('span', 'gp-heart', '♥'));
    });
    renderBar();
    const g = G();
    if (g && filter !== 'all' && !document.querySelector('#galleryGrid .gallery-item')) {
      g.status(filter === 'fav' ? 'No favourites yet. Select photos and tap ♥.' : 'This album is empty. Select photos and tap Album.', 'info');
    }
  }

  // ---- UI -----------------------------------------------------------------------
  function ensureChrome() {
    const view = document.getElementById('galleryView');
    if (!view || view.dataset.gpReady) return;
    view.dataset.gpReady = '1';
    // filter bar
    const bar = el('div', 'gp-bar'); bar.id = 'galleryProBar';
    document.getElementById('galleryStatus')?.insertAdjacentElement('afterend', bar);
    // import buttons (header +, and the empty state)
    const sync = document.getElementById('gallerySync');
    if (sync && !document.getElementById('galleryImport')) {
      const b = el('button', 'gallery-sync'); b.id = 'galleryImport'; b.type = 'button';
      b.setAttribute('aria-label', 'Import photos'); b.title = 'Import photos from this device';
      b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
      sync.insertAdjacentElement('beforebegin', b);
      b.addEventListener('click', importPhotos);
    }
    const empty = document.getElementById('galleryEmpty');
    if (empty && !document.getElementById('galleryImportEmpty')) {
      const b = el('button', 'gp-btn', 'Import photos'); b.id = 'galleryImportEmpty'; b.type = 'button';
      empty.appendChild(b); b.addEventListener('click', importPhotos);
    }
    // selection actions
    const selBar = document.getElementById('gallerySelectionBar');
    if (selBar) {
      const mk = (id, label, fn) => { const b = el('button', '', label); b.id = id; b.type = 'button'; b.addEventListener('click', fn); selBar.appendChild(b); };
      mk('gallerySelectionFav', '♥ Fav', toggleFavSelected);
      mk('gallerySelectionAlbum', '📁 Album', albumDialog);
      mk('gallerySelectionSend', '↗ Send', sendSelected);
    }
  }
  function renderBar() {
    const bar = document.getElementById('galleryProBar'); if (!bar) return;
    const items = G()?.items() || [];
    bar.replaceChildren();
    const chip = (label, on, fn) => { const b = el('button', 'gp-chip' + (on ? ' on' : ''), label); b.type = 'button'; b.addEventListener('click', fn); bar.appendChild(b); };
    const set = f => () => { filter = f; G()?.render(); };
    chip('All', filter === 'all', set('all'));
    chip('♥ ' + items.filter(i => isFav(i.id)).length, filter === 'fav', set('fav'));
    data.albums.forEach(a => chip(a.name, filter === a.id, set(a.id)));
    if (filter !== 'all' && filter !== 'fav') {
      const del = el('button', 'gp-chip gp-del', 'Delete album'); del.type = 'button';
      del.addEventListener('click', () => {
        data.albums = data.albums.filter(a => a.id !== filter);
        Object.keys(data.map).forEach(k => { if (data.map[k] === filter) delete data.map[k]; });
        filter = 'all'; save(); G()?.render();
      });
      bar.appendChild(del);
    }
  }
  const selectedIds = () => [...(G()?.selection() || [])].map(String);
  function toggleFavSelected() {
    const ids = selectedIds(); if (!ids.length) return;
    const allFav = ids.every(isFav);
    data.fav = allFav ? data.fav.filter(i => !ids.includes(i)) : [...new Set([...data.fav, ...ids])];
    save(); G().selection().clear(); G().render();
    G().status(allFav ? 'Removed from favourites' : ids.length + ' added to favourites', 'info');
  }
  function albumDialog() {
    const ids = selectedIds(); if (!ids.length) return;
    const dlg = el('div', 'gp-dialog');
    const card = el('div', 'gp-card');
    card.appendChild(el('h3', '', 'Add to album'));
    const list = el('div', 'gp-list');
    data.albums.forEach(a => { const b = el('button', 'gp-btn ghost', a.name); b.type = 'button'; b.addEventListener('click', () => done(a.id)); list.appendChild(b); });
    card.appendChild(list);
    const input = el('input'); input.type = 'text'; input.maxLength = 30; input.placeholder = 'New album name'; input.setAttribute('aria-label', 'New album name');
    const create = el('button', 'gp-btn', 'Create & add'); create.type = 'button';
    const cancel = el('button', 'gp-btn ghost', 'Cancel'); cancel.type = 'button';
    card.append(input, create, cancel); dlg.appendChild(card); document.body.appendChild(dlg);
    const close = () => dlg.remove();
    function done(albumId) {
      ids.forEach(i => { data.map[i] = albumId; });
      save(); close(); G().selection().clear(); G().render();
      G().status(ids.length + ' added to album', 'info');
    }
    create.addEventListener('click', () => {
      const name = input.value.trim().slice(0, 30); if (!name) { input.focus(); return; }
      let alb = data.albums.find(a => a.name.toLowerCase() === name.toLowerCase());
      if (!alb) { if (data.albums.length >= 30) return; alb = { id: newId(), name }; data.albums.push(alb); }
      done(alb.id);
    });
    cancel.addEventListener('click', close);
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  }

  // ---- send to chat -------------------------------------------------------------
  async function sendSelected() {
    const ids = selectedIds(); const g = G(); if (!ids.length || !g) return;
    const items = g.items().filter(i => ids.includes(String(i.id)));
    if (items.length > MAX_SEND) { g.status('Send up to ' + MAX_SEND + ' photos at a time.', 'warning'); return; }
    g.status('Sending ' + items.length + ' photo' + (items.length === 1 ? '' : 's') + '…', 'info');
    try {
      const files = await Promise.all(items.map(async (it, n) => {
        const blob = await (await fetch(it.dataUrl)).blob();
        return new File([blob], 'photo_' + (n + 1) + '.jpg', { type: blob.type || 'image/jpeg' });
      }));
      if (navigator.canShare?.({ files }) && !window.Telegram?.WebApp?.initData) { await navigator.share({ files }); g.status('Shared', 'info'); return; }
      let sent = 0, via = '';
      for (const f of files) { const r = await window.ShytphoneFiles.save(f.name, f, f.type); via = r.method; sent++; }
      g.selection().clear(); g.render();
      g.status(via === 'telegram' ? sent + ' photo(s) sent to your Telegram chat — open it to save or forward.' : sent + ' photo(s) downloaded.', 'info');
    } catch (error) { g.status(error?.message || 'Could not send the photos.', 'error'); }
  }

  // ---- import from device -------------------------------------------------------
  function readImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
      img.src = url;
    });
  }
  async function prepare(file) {
    const { img, url } = await readImage(file);
    try {
      const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.86);
    } finally { URL.revokeObjectURL(url); }
  }
  async function importPhotos() {
    const g = G(); if (!g || importing) return;
    if (!window.Telegram?.WebApp?.Serverless?.call) { g.status('Open Shytphone inside Telegram to import photos.', 'warning'); return; }
    const input = el('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.style.display = 'none';
    document.body.appendChild(input);
    const files = await new Promise(resolve => {
      input.addEventListener('change', () => resolve([...input.files]), { once: true });
      input.addEventListener('cancel', () => resolve([]), { once: true });
      input.click();
    });
    input.remove();
    if (!files.length) return;
    importing = true;
    let ok = 0, failed = 0, lastError = '';
    try {
      for (let n = 0; n < files.length; n++) {
        g.status('Importing ' + (n + 1) + ' of ' + files.length + '…', 'info');
        try {
          const dataUrl = await prepare(files[n]);
          await window.ShytphoneFiles.call('gallery_import', { dataUrl, name: files[n].name });
          ok++;
        } catch (error) { failed++; lastError = error?.message || ''; }
      }
    } finally { importing = false; }
    g.reload();
    setTimeout(() => g.status('Imported ' + ok + ' photo' + (ok === 1 ? '' : 's') + (failed ? ' · ' + failed + ' failed' + (lastError ? ' (' + lastError + ')' : '') : ''), failed ? 'warning' : 'info'), 1200);
  }

  window.ShytphoneGalleryPro = { filter: filterItems, decorate, importPhotos, _data: () => data };
  const init = () => { ensureChrome(); renderBar(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
