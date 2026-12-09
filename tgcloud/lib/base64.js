// Isolate-safe base64 helpers (the platform isolate has no Buffer).
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Map([...CHARS].map((c, i) => [c, i]));

export function decodeBase64(raw) {
  const clean = String(raw || '').replace(/^data:[^,]+;base64,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const out = new Uint8Array(Math.floor(clean.length * 3 / 4));
  let buffer = 0, bits = 0, n = 0;
  for (const ch of clean) {
    if (ch === '=') break;
    buffer = (buffer << 6) | LOOKUP.get(ch);
    bits += 6;
    if (bits >= 8) { bits -= 8; out[n++] = (buffer >> bits) & 255; buffer &= (1 << bits) - 1; }
  }
  return out.slice(0, n);
}
