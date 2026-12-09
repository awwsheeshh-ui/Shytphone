/* Telegram Mini App compatibility helpers for features that come from the
 * Android app (Sheesh's Phone).
 *
 * The Android app can write straight to Downloads (Storage Access Framework /
 * MediaStore). A Mini App cannot: `<a download>` on a blob: URL is unreliable
 * inside Telegram's WebViews (it silently does nothing on iOS and many Android
 * builds). The bypass is to hand the file to the bot, which sends it to the
 * user's own chat as a document. If the bot cannot be reached (or the file is
 * too large for a JSON call) we fall back to a normal browser download.
 *
 *   ShytphoneFiles.save(name, blobOrText, mime) -> Promise<{method, fileName, bytes, where}>
 *   ShytphoneFiles.pickFile(accept)             -> Promise<File|null>
 *   ShytphoneFiles.call(endpoint, payload)      -> Promise<result>  (Serverless.call with unwrapping)
 */
(() => {
  'use strict';
  const tg = window.Telegram?.WebApp;
  const MAX_BYTES = 6 * 1024 * 1024; // keep the base64 JSON body comfortably small

  function toBlob(data, mime) {
    if (data instanceof Blob) return data;
    return new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: mime || 'text/plain' });
  }
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the file.'));
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.readAsDataURL(blob);
    });
  }
  function unwrap(error, response) {
    if (response === undefined) {
      if (error instanceof Error || (error && (error.message || error.error))) return { error: error.message || error.error };
      response = error; error = null;
    }
    if (error) return { error: error.message || String(error) };
    let result = response?.result ?? response;
    if (typeof result === 'string') { try { result = JSON.parse(result); } catch (_) {} }
    if (result?.error || result?.ok === false) return { error: String(result.error || result.message || 'Request failed') };
    return { result };
  }
  function call(endpoint, payload) {
    return new Promise((resolve, reject) => {
      if (!tg?.Serverless?.call) { reject(new Error('Open Shytphone inside Telegram.')); return; }
      let settled = false;
      const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error('Telegram did not answer in time.')); } }, 45000);
      try {
        tg.Serverless.call(endpoint, payload, (error, response) => {
          if (settled) return;
          settled = true; clearTimeout(timer);
          const out = unwrap(error, response);
          if (out.error) reject(new Error(out.error)); else resolve(out.result);
        });
      } catch (error) { settled = true; clearTimeout(timer); reject(error); }
    });
  }
  function browserDownload(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  const cleanName = name => String(name || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').slice(0, 100) || 'file';

  async function save(name, data, mime) {
    const fileName = cleanName(name);
    const blob = toBlob(data, mime);
    const inTelegram = !!(tg?.initData && tg?.Serverless?.call);
    if (inTelegram && blob.size > 0 && blob.size <= MAX_BYTES) {
      try {
        const result = await call('send_file', { name: fileName, mime: blob.type || mime || 'application/octet-stream', base64: await blobToBase64(blob) });
        if (result?.sent) return { method: 'telegram', fileName, bytes: blob.size, where: 'your Telegram chat with the bot' };
      } catch (error) {
        console.warn('send_file failed, falling back to download', error);
      }
    }
    browserDownload(blob, fileName);
    const why = inTelegram && blob.size > MAX_BYTES ? ' (too large to send to chat)' : '';
    return { method: 'download', fileName, bytes: blob.size, where: 'your browser downloads' + why };
  }

  function pickFile(accept) {
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      if (accept) input.accept = accept;
      input.style.display = 'none';
      input.addEventListener('change', () => { resolve(input.files?.[0] || null); input.remove(); }, { once: true });
      input.addEventListener('cancel', () => { resolve(null); input.remove(); }, { once: true });
      document.body.appendChild(input);
      input.click();
    });
  }

  window.ShytphoneFiles = { save, pickFile, call, blobToBase64, MAX_BYTES };
})();
