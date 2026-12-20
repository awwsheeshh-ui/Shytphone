import { db, EndpointError } from 'sdk';
import { eq } from 'sdk/db';
import { userNotesPro } from '../schema.js';
import { requireUser } from '../lib/auth.js';
import { saveLegacy } from '../lib/legacy-sync.js';

// Notes Pro is its own app with its own snapshot table. It never reads or
// writes `user_notes` (the classic Notes), so both can be used side by side.
//
// The synced payload is the whole store the client keeps: `notes`, `trash`,
// `notebooks`, `settings` and the `media` map (base64 images, doodles and
// voice notes attached to blocks). The client already re-sanitizes every
// block's inline HTML through NotesProCore.normalizeStore when it loads a
// store, so the server validates structure and sizes here instead of running
// a second HTML sanitizer that would strip the app's own formatting.
//
// The payload contract matches the other snapshot apps: the client sends the
// full store plus the `updatedAt` it last saw, and a stale write is refused
// instead of clobbering a newer copy.

const BLOCK_TYPES = ['h1', 'h2', 'h3', 'p', 'note', 'ul', 'ol', 'todo', 'hr', 'img', 'table', 'audio', 'file'];

export default async function (input, ctx) {
  const userId = await requireUser(ctx);

  const action = input?.action || 'load';
  if (action === 'load') {
    const row = await db.select().from(userNotesPro)
      .where(eq(userNotesPro.userId, userId)).get();
    const store = row?.data && typeof row.data === 'object' ? row.data : null;
    return {
      store: store || { v: 1, notes: [], trash: [], notebooks: [], settings: {}, media: {} },
      updatedAt: row?.updatedAt || 0,
    };
  }

  if (action === 'save') {
    const store = input?.store;
    if (!store || typeof store !== 'object' || Array.isArray(store)) {
      throw new EndpointError('Invalid Notes Pro payload.');
    }
    if (!Array.isArray(store.notes) || !Array.isArray(store.trash) ||
        store.notes.length > 500 || store.trash.length > 500) {
      throw new EndpointError('Notes Pro store has too many notes.');
    }
    const media = store.media;
    if (media !== undefined && (media === null || typeof media !== 'object' || Array.isArray(media))) {
      throw new EndpointError('Invalid Notes Pro media payload.');
    }
    const serialized = JSON.stringify({ notes: store.notes, trash: store.trash, notebooks: store.notebooks, settings: store.settings, media });
    if (serialized.length > 850000) {
      throw new EndpointError('Notes Pro is too large to sync. Remove a large image or doodle.');
    }
    const notes = store.notes.concat(store.trash);
    for (const note of notes) {
      if (!note || typeof note.id !== 'string' || note.id.length > 100 ||
          !Array.isArray(note.blocks) || note.blocks.length > 500) {
        throw new EndpointError('One of your Notes Pro notes is invalid.');
      }
      for (const block of note.blocks) {
        if (!block || typeof block !== 'object' || BLOCK_TYPES.indexOf(block.t) < 0) {
          throw new EndpointError('One of your Notes Pro notes is invalid.');
        }
        if (typeof block.html !== 'string' || block.html.length > 40000) {
          throw new EndpointError('One of your Notes Pro blocks is too large.');
        }
      }
    }
    if (input.expectedUpdatedAt !== undefined && (!Number.isSafeInteger(input.expectedUpdatedAt) || input.expectedUpdatedAt < 0)) {
      throw new EndpointError('Invalid sync version.');
    }
    const result = await saveLegacy(userNotesPro, 'data', userId, {
      v: 1,
      notes: store.notes,
      trash: store.trash,
      notebooks: Array.isArray(store.notebooks) ? store.notebooks : [],
      settings: store.settings && typeof store.settings === 'object' ? store.settings : {},
      media: media || {},
    }, input.expectedUpdatedAt);
    return { ...result, count: store.notes.length };
  }

  throw new EndpointError('Unknown Notes Pro action.');
}
