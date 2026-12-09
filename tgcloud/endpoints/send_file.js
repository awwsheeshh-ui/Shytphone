import { api, EndpointError, InputFile } from 'sdk';
import { requireUser } from '../lib/auth.js';
import { decodeBase64 } from '../lib/base64.js';

// Mini Apps cannot reliably save files to the phone (no Android SAF/MediaStore
// and flaky `<a download>` inside Telegram WebViews). This endpoint is the
// bypass: the Mini App uploads the finished file and the bot delivers it to the
// caller's own private chat as a document. It only ever sends to the verified
// caller (ctx.initData.user.id) and never to an id supplied by the client.
const MAX_BYTES = 6 * 1024 * 1024;
const MAX_PER_MINUTE = 8;
const recent = new Map(); // userId -> [timestamps] (best-effort, per isolate)

const ALLOWED_MIME = /^(application\/(pdf|json|zip|octet-stream)|image\/(jpeg|png|webp|gif)|text\/(plain|markdown|html|csv)|audio\/[\w.+-]+|video\/[\w.+-]+)$/;

function safeFileName(name) {
  const cleaned = String(name || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/^\.+/, '').slice(0, 100);
  return cleaned || 'file';
}

export default async function (input, ctx) {
  const userId = await requireUser(ctx);
  const chatId = Number(ctx?.initData?.user?.id);
  if (!Number.isSafeInteger(chatId) || chatId <= 0) throw new EndpointError('Open Shytphone from Telegram.');

  const now = Date.now();
  const stamps = (recent.get(userId) || []).filter(t => now - t < 60000);
  if (stamps.length >= MAX_PER_MINUTE) throw new EndpointError('Too many files at once. Wait a moment and try again.');

  const name = safeFileName(input?.name);
  const mime = ALLOWED_MIME.test(String(input?.mime || '')) ? String(input.mime) : 'application/octet-stream';
  if (typeof input?.base64 !== 'string' || input.base64.length > Math.ceil(MAX_BYTES * 4 / 3) + 8) {
    throw new EndpointError('That file is too large to send. Try a smaller one.');
  }
  const bytes = decodeBase64(input.base64);
  if (!bytes.length || bytes.length > MAX_BYTES) throw new EndpointError('That file is empty or too large.');

  stamps.push(now); recent.set(userId, stamps);
  await api.sendDocument({
    chat_id: chatId,
    document: new InputFile(bytes, name, { type: mime }),
    caption: 'Saved from Shytphone · ' + name,
  });
  return { sent: true, name, bytes: bytes.length };
}
