import { api, db, EndpointError, InputFile } from 'sdk';
import { eq } from 'sdk/db';
import { galleryItems } from '../schema.js';
import { requireUser } from '../lib/auth.js';
import { decodeBase64 } from '../lib/base64.js';
import { STORAGE_CHANNEL_ID, GALLERY_MAX_FILE_BYTES } from '../lib/config.js';

// Android's Gallery can import photos from the phone with the Storage Access
// Framework. A Mini App can only get files through <input type="file">, so the
// client downsizes the photo and posts it here; the bot stores it in the same
// private channel the Gallery already reads from, owned by the verified caller.
const MAX_ITEMS_PER_USER = 500;
const MAX_CAPTION = 200;

export default async function (input, ctx) {
  const userId = await requireUser(ctx);

  const match = /^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/.exec(String(input?.dataUrl || ''));
  if (!match) throw new EndpointError('Only JPEG, PNG or WebP photos can be imported.');
  if (match[2].length > Math.ceil(GALLERY_MAX_FILE_BYTES * 4 / 3) + 8) throw new EndpointError('That photo is too large.');
  const bytes = decodeBase64(match[2]);
  if (!bytes.length || bytes.length > GALLERY_MAX_FILE_BYTES) throw new EndpointError('That photo is empty or too large.');

  const count = await db.$count(galleryItems, eq(galleryItems.userId, userId));
  if (count >= MAX_ITEMS_PER_USER) throw new EndpointError('Gallery is full. Delete some photos before importing more.');

  const caption = String(input?.name || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/\[[^\]]*\]/g, '').trim().slice(0, MAX_CAPTION);
  const ext = match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg';
  const message = await api.sendPhoto({
    chat_id: STORAGE_CHANNEL_ID,
    photo: new InputFile(bytes, 'import.' + ext, { type: match[1] }),
    caption: caption || undefined,
  });
  const sizes = Array.isArray(message?.photo) ? message.photo : [];
  const photo = sizes[sizes.length - 1];
  if (!message?.message_id || !photo?.file_id || !photo?.file_unique_id) throw new EndpointError('Telegram did not confirm the upload.');

  const rows = await db.insert(galleryItems).values({
    channelId: STORAGE_CHANNEL_ID,
    messageId: Number(message.message_id),
    fileId: photo.file_id,
    fileUniqueId: photo.file_unique_id,
    userId,
    mediaType: 'photo',
    mimeType: 'image/jpeg',
    caption,
    createdAt: Math.floor(Date.now() / 1000),
  }).onConflictDoUpdate({
    target: [galleryItems.channelId, galleryItems.messageId, galleryItems.fileUniqueId],
    set: { userId },
  }).returning().run();
  return { id: rows?.[0]?.id ?? null, size: bytes.length };
}
