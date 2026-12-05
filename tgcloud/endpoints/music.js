import { api, db, EndpointError } from 'sdk';
import { and, desc, eq } from 'sdk/db';
import { musicItems } from '../schema.js';
import { STORAGE_CHANNEL_ID, MUSIC_MAX_FILE_BYTES } from '../lib/config.js';

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function toBase64(bytes) {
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
    throw new EndpointError('Open Shytphone from Telegram to access your Music library.');
  }
  const action = input?.action || 'list';
  if (action === 'list') {
    const rows = await db.select().from(musicItems)
      .where(and(eq(musicItems.userId, user.id), eq(musicItems.channelId, STORAGE_CHANNEL_ID)))
      .orderBy(desc(musicItems.createdAt), desc(musicItems.id)).limit(150).all();
    return { items: rows.map(row => ({
      id: row.id, title: row.title, artist: row.artist || '', album: row.album || '',
      mimeType: row.mimeType, duration: row.duration || 0, size: row.size || 0, createdAt: row.createdAt,
    })) };
  }
  if (action === 'get') {
    const id = Number(input?.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new EndpointError('Select a valid track.');
    const row = await db.select().from(musicItems)
      .where(and(eq(musicItems.id, id), eq(musicItems.userId, user.id), eq(musicItems.channelId, STORAGE_CHANNEL_ID))).get();
    if (!row) throw new EndpointError('Track not found in your Music library.');
    const bytes = await api.getFileContent(row.fileId);
    if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MUSIC_MAX_FILE_BYTES) {
      throw new EndpointError('This track is empty, too large or could not be loaded.');
    }
    return { item: { id: row.id, title: row.title, artist: row.artist || '', mimeType: row.mimeType, duration: row.duration || 0, dataUrl: 'data:' + row.mimeType + ';base64,' + toBase64(bytes) } };
  }
  if (action === 'delete') {
    const id = Number(input?.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new EndpointError('Select a valid track.');
    const where = and(eq(musicItems.id, id), eq(musicItems.userId, user.id), eq(musicItems.channelId, STORAGE_CHANNEL_ID));
    const row = await db.select().from(musicItems).where(where).get();
    if (!row) throw new EndpointError('Track not found.');
    const result = await api.deleteMessage({ chat_id: STORAGE_CHANNEL_ID, message_id: row.messageId });
    if (result === false || result?.ok === false) throw new EndpointError('Telegram did not confirm track deletion.');
    await db.delete(musicItems).where(where).run();
    return { ok: true, id };
  }
  throw new EndpointError('Unknown Music action.');
}
