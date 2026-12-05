import { api, db } from 'sdk';
import { eq } from 'sdk/db';
import { galleryUploadSessions, galleryItems, musicUploadSessions, musicItems } from '../schema.js';

import { STORAGE_CHANNEL_ID, GALLERY_MAX_FILE_BYTES, MUSIC_MAX_FILE_BYTES } from '../lib/config.js';
import { stripOwnerMarkers, isAllowedImageSize } from '../lib/gallery.js';

export default async function (message) {
  const userId = Number(message?.from?.id);
  const chatId = Number(message?.chat?.id);
  if (!userId || !chatId || message?.chat?.type !== 'private') return;

  const text = String(message.text || '').trim();
  if (/^\/gallery(?:@\w+)?(?:\s|$)/i.test(text)) {
    await db.insert(galleryUploadSessions).values({
      userId, active: true, startedAt: Math.floor(Date.now() / 1000),
    }).onConflictDoUpdate({
      target: galleryUploadSessions.userId,
      set: { active: true, startedAt: Math.floor(Date.now() / 1000) },
    }).run();
    await api.sendMessage({
      chat_id: chatId,
      text: 'Gallery upload is ready. Send one or more photos or image files here. When finished, send /done.',
    });
    return;
  }

  if (/^\/done(?:@\w+)?(?:\s|$)/i.test(text)) {
    await db.delete(galleryUploadSessions).where(eq(galleryUploadSessions.userId, userId)).run();
    await db.delete(musicUploadSessions).where(eq(musicUploadSessions.userId, userId)).run();
    await api.sendMessage({ chat_id: chatId, text: 'Upload finished. Your new media is ready to sync in Shytphone.' });
    return;
  }


  const musicSession = await db.select().from(musicUploadSessions)
    .where(eq(musicUploadSessions.userId, userId)).get();
  if (musicSession?.active) {
    if (Math.floor(Date.now() / 1000) - Number(musicSession.startedAt || 0) > 1800) {
      await db.delete(musicUploadSessions).where(eq(musicUploadSessions.userId, userId)).run();
      await api.sendMessage({ chat_id: chatId, text: 'Music upload session expired. Send /music to start again.' });
      return;
    }
    const audio = message.audio || null;
    const doc = message.document || null;
    const docMime = String(doc?.mime_type || '').toLowerCase();
    const docName = String(doc?.file_name || '');
    const isAudioDocument = !!doc && (docMime.startsWith('audio/') || /\\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(docName));
    if (!audio && !isAudioDocument) {
      if (text) await api.sendMessage({ chat_id: chatId, text: 'Send an audio track or music file, or /done when finished.' });
      return;
    }
    const fileSize = Number(audio?.file_size ?? doc?.file_size);
    if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MUSIC_MAX_FILE_BYTES) {
      await api.sendMessage({ chat_id: chatId, text: 'That audio file is too large. Please send a track no larger than 12 MB.' });
      return;
    }
    try {
      const copied = await api.copyMessage({ chat_id: STORAGE_CHANNEL_ID, from_chat_id: chatId, message_id: message.message_id });
      const messageId = Number(copied?.message_id);
      const media = audio || doc;
      if (!messageId || !media?.file_id || !media?.file_unique_id) throw new Error('Telegram did not return a complete audio reference');
      const fallbackName = String(doc?.file_name || 'Untitled track').replace(/\\.[^.]+$/, '');
      const title = String(audio?.title || fallbackName || 'Untitled track').trim().slice(0, 180) || 'Untitled track';
      const artist = String(audio?.performer || '').trim().slice(0, 140);
      const album = String(audio?.title ? (audio?.performer || '') : '').trim().slice(0, 140);
      const mimeType = audio ? 'audio/mpeg' : (docMime.startsWith('audio/') ? docMime : 'audio/mpeg');
      await db.insert(musicItems).values({
        userId, channelId: STORAGE_CHANNEL_ID, messageId,
        fileId: media.file_id, fileUniqueId: media.file_unique_id,
        title, artist, album, mimeType,
        duration: Math.max(0, Number(audio?.duration) || 0),
        size: fileSize, createdAt: Math.floor(Date.now() / 1000),
      }).onConflictDoUpdate({
        target: [musicItems.channelId, musicItems.messageId, musicItems.fileUniqueId],
        set: { userId, title, artist, album, mimeType, duration: Math.max(0, Number(audio?.duration) || 0), size: fileSize },
      }).run();
      await api.sendMessage({ chat_id: chatId, text: 'Added to your Shytphone Music library: ' + title });
    } catch (error) {
      console.error('Music copy failed', error);
      await api.sendMessage({ chat_id: chatId, text: 'I could not save that track. Check that the bot can post in its private storage channel and try again.' });
    }
    return;
  }

  const session = await db.select().from(galleryUploadSessions)
    .where(eq(galleryUploadSessions.userId, userId)).get();
  if (!session?.active) return;
  if (Math.floor(Date.now() / 1000) - Number(session.startedAt || 0) > 1800) {
    await db.delete(galleryUploadSessions).where(eq(galleryUploadSessions.userId, userId)).run();
    await api.sendMessage({ chat_id: chatId, text: 'Gallery upload session expired. Send /gallery to start again.' });
    return;
  }

  const isPhoto = Array.isArray(message.photo) && message.photo.length > 0;
  const isImageDocument = String(message.document?.mime_type || '').startsWith('image/');
  if (!isPhoto && !isImageDocument) {
    if (text) await api.sendMessage({
      chat_id: chatId,
      text: 'Send a photo or an image file, or /done when you are finished.',
    });
    return;
  }

  const mediaSize = isPhoto ? message.photo[message.photo.length - 1]?.file_size : message.document?.file_size;
  if (!isAllowedImageSize(mediaSize, GALLERY_MAX_FILE_BYTES)) {
    await api.sendMessage({ chat_id: chatId, text: 'That image is too large. Please send an image no larger than 8 MB.' });
    return;
  }
  const marker = '[shytphone_user:' + userId + ']';
  const originalCaption = stripOwnerMarkers(message.caption).slice(0, 850);
  const caption = (originalCaption ? originalCaption + '\n' : '') + marker;
  try {
    const copied = await api.copyMessage({
      chat_id: STORAGE_CHANNEL_ID,
      from_chat_id: chatId,
      message_id: message.message_id,
      caption,
    });
    const copiedMessageId = Number(copied?.message_id);
    const photoSizes = Array.isArray(message.photo) ? message.photo : [];
    const photo = photoSizes[photoSizes.length - 1];
    const doc = message.document;
    const media = photo?.file_id ? {
      fileId: photo.file_id,
      fileUniqueId: photo.file_unique_id,
      mediaType: 'photo',
      mimeType: 'image/jpeg',
    } : {
      fileId: doc.file_id,
      fileUniqueId: doc.file_unique_id,
      mediaType: 'image',
      mimeType: String(doc.mime_type || 'image/jpeg'),
    };
    if (!copiedMessageId || !media.fileId || !media.fileUniqueId) throw new Error('Telegram did not return a complete copied image reference');
    if (copiedMessageId && media.fileId && media.fileUniqueId) {
      await db.insert(galleryItems).values({
        channelId: STORAGE_CHANNEL_ID,
        messageId: copiedMessageId,
        fileId: media.fileId,
        fileUniqueId: media.fileUniqueId,
        userId,
        mediaType: media.mediaType,
        mimeType: media.mimeType,
        caption: originalCaption,
        createdAt: Math.floor(Date.now() / 1000),
      }).onConflictDoUpdate({
        target: [galleryItems.channelId, galleryItems.messageId, galleryItems.fileUniqueId],
        set: { userId },
      }).run();
    }
    await api.sendMessage({ chat_id: chatId, text: 'Saved to your Shytphone Gallery.' });
  } catch (error) {
    console.error('Gallery copy failed', error);
    await api.sendMessage({
      chat_id: chatId,
      text: 'I could not save that image. Please check that the bot can post in its storage channel and try again.',
    });
  }
}
