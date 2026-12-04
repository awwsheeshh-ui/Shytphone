import { api, db, EndpointError, InputFile } from 'sdk';
import { and, eq } from 'sdk/db';
import { journalMedia } from '../schema.js';
import { STORAGE_CHANNEL_ID } from '../lib/config.js';

const MAX_BYTES = 900 * 1024;
const MAX_IDS = 20;
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeDataUrl(value) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(value || ''));
  if (!match) throw new EndpointError('Only JPEG, PNG or WebP journal images are supported.');
  const raw = match[2];
  if (raw.length > Math.ceil(MAX_BYTES * 4 / 3) + 8) throw new EndpointError('Image is too large. Choose a smaller image.');
  const out = new Uint8Array(Math.floor(raw.length * 3 / 4));
  let buffer = 0, bits = 0, offset = 0;
  for (const ch of raw) {
    if (ch === '=') break;
    const n = CHARS.indexOf(ch);
    if (n < 0) throw new EndpointError('Invalid image data.');
    buffer = (buffer << 6) | n;
    bits += 6;
    if (bits >= 8) { bits -= 8; out[offset++] = (buffer >> bits) & 255; }
  }
  const bytes = out.slice(0, offset);
  if (!bytes.length || bytes.length > MAX_BYTES) throw new EndpointError('Image is empty or too large.');
  return { bytes, mimeType: match[1] };
}

function encodeBase64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], hasB = i + 1 < bytes.length, hasC = i + 2 < bytes.length;
    const b = hasB ? bytes[i + 1] : 0, c = hasC ? bytes[i + 2] : 0;
    out += CHARS[a >> 2];
    out += CHARS[((a & 3) << 4) | (b >> 4)];
    out += hasB ? CHARS[((b & 15) << 2) | (c >> 6)] : '=';
    out += hasC ? CHARS[c & 63] : '=';
  }
  return out;
}

export default async function (input, ctx) {
  const user = ctx?.initData?.user;
  if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) {
    throw new EndpointError('Open Shytphone from Telegram to manage Journal images.');
  }

  const action = input?.action || 'get';
  if (action === 'upload') {
    const { bytes, mimeType } = decodeDataUrl(input.dataUrl);
    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    const message = await api.sendPhoto({
      chat_id: STORAGE_CHANNEL_ID,
      photo: new InputFile(bytes, 'journal-image.' + ext, { type: mimeType }),
      caption: 'Private Shytphone Journal media',
    });
    const photo = Array.isArray(message?.photo) ? message.photo[message.photo.length - 1] : null;
    if (!message?.message_id || !photo?.file_id) throw new EndpointError('Telegram did not confirm the image upload.');
    const rows = await db.insert(journalMedia).values({
      userId: user.id,
      fileId: photo.file_id,
      messageId: message.message_id,
      mimeType,
      size: bytes.length,
      createdAt: Math.floor(Date.now() / 1000),
    }).returning().run();
    return { id: rows[0].id, mimeType, size: bytes.length };
  }

  if (action === 'get') {
    const ids = [...new Set((Array.isArray(input?.ids) ? input.ids : [])
      .map(Number).filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, MAX_IDS);
    const items = [];
    for (const id of ids) {
      const row = await db.select().from(journalMedia)
        .where(and(eq(journalMedia.id, id), eq(journalMedia.userId, user.id))).get();
      if (!row) continue;
      try {
        const bytes = await api.getFileContent(row.fileId);
        if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MAX_BYTES) continue;
        items.push({ id: row.id, dataUrl: 'data:' + row.mimeType + ';base64,' + encodeBase64(bytes) });
      } catch (error) {
        console.warn('Journal media load failed', row.id, error);
      }
    }
    return { items };
  }

  if (action === 'delete') {
    const id = Number(input?.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new EndpointError('Select a valid Journal image.');
    const where = and(eq(journalMedia.id, id), eq(journalMedia.userId, user.id));
    const row = await db.select().from(journalMedia).where(where).get();
    if (!row) throw new EndpointError('Journal image not found.');
    const result = await api.deleteMessage({ chat_id: STORAGE_CHANNEL_ID, message_id: row.messageId });
    if (result === false || result?.ok === false) throw new EndpointError('Telegram did not confirm image deletion.');
    await db.delete(journalMedia).where(where).run();
    return { ok: true, id };
  }

  throw new EndpointError('Unknown Journal media action.');
}
