import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(path, 'utf8');

// --- the Notes Pro endpoint, driven against an in-memory store ---------
const endpointSource = read('tgcloud/endpoints/notes_pro.js')
  .replace(/^import .*;\n/gm, '')
  .replace('export default async function', 'async function endpoint');

class EndpointError extends Error {
  constructor(description) { super(description); this.description = description; }
}

function makeStore() {
  const rows = new Map(); // table -> Map(userId -> row)
  const tableOf = name => {
    if (!rows.has(name)) rows.set(name, new Map());
    return rows.get(name);
  };
  const db = {
    select() {
      const q = {};
      const b = {
        from(t) { q.t = t; return b; },
        where(cond) { q.userId = cond?.userId; return b; },
        async get() {
          const all = [...tableOf(q.t).values()];
          if (q.userId === undefined) return all[0] ?? null;
          return all.find(row => row.userId === q.userId) ?? null;
        },
      };
      return b;
    },
    insert(t) {
      const store = tableOf(t);
      const b = {};
      b.values = v => { b.v = v; return b; };
      b.onConflictDoNothing = () => b;
      b.onConflictDoUpdate = o => { b.upd = o.set ?? o; return b; };
      b.returning = () => b;
      b.run = async () => {
        const existing = store.get(b.v.userId);
        if (existing) store.set(b.v.userId, { ...existing, ...(b.upd || {}), ...b.v });
        else store.set(b.v.userId, { ...b.v });
        return [{ ...store.get(b.v.userId) }];
      };
      return b;
    },
    update(t) {
      const store = tableOf(t);
      const b = {};
      b.set = v => { b.v = v; return b; };
      b.where = () => b;
      b.returning = () => b;
      b.run = async () => {
        const [id, row] = [...store.entries()][0] ?? [];
        if (!row) return [];
        store.set(id, { ...row, ...b.v });
        return [{ ...store.get(id) }];
      };
      return b;
    },
  };
  // saveLegacy compares against a known `updatedAt`
  const sandbox = {
    __out: {}, db, EndpointError,
    and: () => ({}), eq: (column, userId) => ({ userId }), sql: () => ({}),
    requireUser: ctx => ctx?.initData?.user?.id,
    userNotesPro: 'user_notes_pro',
    saveLegacy: async (table, column, userId, data, expected) => {
      const store = tableOf(table);
      const row = store.get(userId);
      if (expected === 0 && row) return { ok: false, conflict: true };
      if (typeof expected === 'number' && expected !== 0 && row && row.updatedAt !== expected) {
        return { ok: false, conflict: true };
      }
      const updatedAt = Math.max(Date.now(), (expected || 0) + 1);
      store.set(userId, { userId, [column]: data, updatedAt });
      return { ok: true, updatedAt };
    },
    Number, Array, JSON, String, Date,
  };
  runInNewContext(`${endpointSource}\n;__out.fn = endpoint;`, sandbox);
  return { endpoint: sandbox.__out.fn, rows, store: tableOf };
}

const as = id => ({ initData: { user: { id } } });
const note = (id, blocks) => ({ id, blocks: blocks || [{ t: 'h1', html: id }] });
const storeOf = (notes, media) => ({ v: 1, notes, trash: [], notebooks: [], settings: {}, media: media || {} });

test('Notes Pro saves and loads its own store without touching the classic Notes', async () => {
  const { endpoint, store } = makeStore();
  store('user_notes').set(7, { userId: 7, notes: [note('old', [{ t: 'h1', html: 'Classic' }])], updatedAt: 5 });
  const empty = await endpoint({ action: 'load' }, as(7));
  assert.equal(empty.updatedAt, 0);
  assert.equal(empty.store.notes.length, 0);
  const saved = await endpoint({ action: 'save', store: storeOf([note('n1', [{ t: 'h1', html: 'Trip' }, { t: 'todo', html: 'Pack' }])], { m1: { src: 'data:image/png;base64,AAAA' } }), expectedUpdatedAt: 0 }, as(7));
  assert.equal(saved.ok, true);
  assert.equal(saved.count, 1);
  const loaded = await endpoint({ action: 'load' }, as(7));
  assert.equal(loaded.store.notes[0].id, 'n1');
  assert.equal(loaded.store.notes[0].blocks[1].t, 'todo');
  assert.equal(loaded.store.media.m1.src, 'data:image/png;base64,AAAA');
  assert.equal(store('user_notes').get(7).notes[0].id, 'old', 'classic Notes snapshot untouched');
  assert.equal(store('user_notes_pro').size, 1);
});

test('a stale Notes Pro write is refused instead of overwriting a newer copy', async () => {
  const { endpoint } = makeStore();
  await endpoint({ action: 'save', store: storeOf([note('n1')]), expectedUpdatedAt: 0 }, as(7));
  const { updatedAt } = await endpoint({ action: 'load' }, as(7));
  await endpoint({ action: 'save', store: storeOf([note('n1', [{ t: 'h1', html: 'Second' }])]), expectedUpdatedAt: updatedAt }, as(7));
  const stale = await endpoint({ action: 'save', store: storeOf([note('n1', [{ t: 'h1', html: 'Stale' }])]), expectedUpdatedAt: updatedAt }, as(7));
  assert.equal(stale.ok, false);
  assert.equal(stale.conflict, true);
});

test('Notes Pro rejects malformed notes and oversized payloads', async () => {
  const { endpoint } = makeStore();
  await assert.rejects(() => endpoint({ action: 'save', store: { v: 1, notes: [{ id: 5 }], trash: [], notebooks: [], settings: {}, media: {} } }, as(7)), /invalid/i);
  await assert.rejects(() => endpoint({ action: 'save', store: { v: 1, notes: [note('n1', [{ t: 'bad-type', html: '' }])], trash: [], notebooks: [], settings: {}, media: {} } }, as(7)), /invalid/i);
  await assert.rejects(() => endpoint({ action: 'save', store: { v: 1, notes: [note('n1', [{ t: 'p', html: 'x'.repeat(40001) }])], trash: [], notebooks: [], settings: {}, media: {} } }, as(7)), /too large/i);
  await assert.rejects(() => endpoint({ action: 'save', store: { v: 1, notes: 'nope', trash: [], notebooks: [], settings: {}, media: {} } }, as(7)), /too many notes/i);
  await assert.rejects(() => endpoint({ action: 'wat' }, as(7)), /Unknown Notes Pro action/);
});

test('Notes Pro validates the sync version like the other snapshot apps', async () => {
  const { endpoint } = makeStore();
  await assert.rejects(() => endpoint({ action: 'save', store: storeOf([note('n1')]), expectedUpdatedAt: -1 }, as(7)), /sync version/i);
});
