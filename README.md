# Shytphone

A Telegram Mini App with a static frontend in `web/` and Telegram Serverless modules in `tgcloud/`.

## Development

Install Node.js 22 and run `npm ci`. Run `npm run check` for JavaScript syntax checks and `npm test` for the automated tests. The static frontend can be served with any static HTTP server; Telegram-specific features require the Mini App to be opened in Telegram and a linked TGCloud project.

## Deployment

The GitHub Actions workflow deploys `main` using the `TGCLOUD_TOKEN` secret, syncs the webhook, then applies safe database migrations. Locally, link the project using the TGCloud CLI, fetch the current snapshot, and review changes before `npm run deploy` and `npm run migrate`. Keep credentials and `.tgcloud/` out of version control. Schema changes should be additive to preserve existing data.

`npm run dev` serves the static frontend on port 8080; it does not emulate Telegram or the Serverless SDK.

## Data and security notes

Goals and To-Do sync use revision checks and retain local edits when a conflict occurs. Notes, Journal and Shyt Lyf use conditional writes with updated clients; older clients still use last-writer-wins for compatibility. Notes Pro uses the same conditional-write snapshot pattern through its own `notes_pro` endpoint and table. An unsynced device copy is kept rather than silently overwritten. If a conflict occurs, use the resolve control in the affected app (or Widgets for preferences) to choose which copy to keep. The replaced copy is saved locally and can be downloaded as JSON; keep a backup before clearing device storage.

Secret Notes uses an account-synced salted PIN verifier. This is an interface lock, **not encryption**: notes are still accessible to the authenticated account and four-digit PINs offer limited protection. Never treat it as a secure vault.

Notes are sanitized both in the client and on the server. The isolate-compatible sanitizer bundle is generated from `scripts/sanitizer-source.mjs` by `npm run build:sanitizer`; its bundled dependency licenses are in `docs/vendor-licenses.md`.

## Database compatibility

Existing per-user snapshot tables remain authoritative, so legacy clients and rows are retained. New per-record tables provide versioned projections for Notes, Journal, To-Do, Goals, Shyt Lyf, widgets and bookmarks. They are backfilled lazily when a user loads a feature and refreshed after successful saves. Projection errors leave the authoritative snapshot intact and are retried on a later load. A projection consumer must compare the manifest version and counts with the current snapshot before using it; old versions can be removed during concurrent backfills. Run safe migrations before relying on the new endpoints or projections.

## Floating companion

A pink, cat-like companion floats above the launcher and every app. Code: `web/js/companion-art.js` (layered SVG, one body for every expression), `web/js/companion-brain.js` (personality / state engine, no DOM), `web/js/companion.js` (controller: drag, menu, sleeping pod, notifications, settings) and `web/css/companion.css`. Preferences, position and her sleeping state are stored per account in `localStorage` under `shytphone-companion-v2`. Notification reactions only use the fact that something arrived; titles and bodies are never read. Settings live in Settings → Companion. Tests: `tests/companion.test.js`.

## Rumi's Home

Rumi (the floating companion) now has her own app, **Rumi's Home**, with a shared state manager (`web/js/rumi-store.js`), a central activity bus (`web/js/rumi-events.js`) and one director (`web/js/rumi-director.js`) that drives both the app and the floating companion. Customization, memories, personality, quiet hours and activity reactions are documented in `docs/rumi.md`. Rumi's data is stored locally per account and is not part of cloud preference sync. Tests: `tests/rumi.test.js`.

## Notes Pro

A second notes app on the home screen, ported from the Android app: block editor with a `/` slash menu, paragraph styles, lists, to-dos, tables, a full doodle editor, voice notes, skins, find, reminders, locked notes and an Import from Notes action. The classic Notes app is untouched. Code: `web/js/notes-pro-core.js` (pure logic), `web/js/notes-pro.js` (the app) and `web/js/notes-pro-doodle.js` (doodle editor), styled by `web/css/notes-pro.css`. With **Auto sync** on, the whole store syncs to the bot's `notes_pro` endpoint (additive table `user_notes_pro`); with it off, everything stays on the device. See `docs/NOTES_PRO.md`. Tests: `tests/notes-pro-core.test.js`, `tests/notes-pro-integration.test.js`, `tests/notes-pro-endpoint.test.js`.

## Android parity features

Notes Pro, Journal 2, Toolbox (incl. a PDF compressor), Re-Focus (Focus Guard), Gallery Pro, Backup & restore and grouped Settings were ported from the Android app. Android-only parts were replaced with Mini App bypasses or skipped; see `docs/miniapp-parity.md`.
