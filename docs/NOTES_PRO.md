# Notes Pro

A second notes app on the Shytphone home screen, ported from the Sheesh's Phone
(Android) app. The classic **Notes** app is untouched; Notes Pro keeps its own
data and can import from it.

## Files

| File | Role |
| --- | --- |
| `web/js/notes-pro-core.js` | Pure logic (no DOM): block model, slash commands, sanitizer, store normalizer, sorting/filtering, numbering, legacy import, PIN hashing, doodle maths. Unit tested in plain Node. |
| `web/js/notes-pro.js` | The app: list, editor, menus, sheets, settings, trash. Public API `window.ShytphoneNotesPro` (`open`, `close`, `back`). |
| `web/js/notes-pro-doodle.js` | Doodle editor (`window.NotesProDoodle`). |
| `web/css/notes-pro.css` | Styles; every class is `np-` / `nd-` prefixed. |
| `web/assets/logos/notes-pro.svg` | Logo artwork. |
| `tgcloud/endpoints/notes_pro.js` | Cloud sync endpoint (`load` / `save`). |
| `tgcloud/schema.js` | Additive `user_notes_pro` snapshot table. |

## What it does

* **List**: collapsing "Notes" title and count, chips (notebooks drawer, All notes,
  Favourites, Audio summaries), the *Turn on Auto sync* banner (Dismiss / Turn on),
  collapsible **Pin** and **Other** card groups with thumbnails, yellow ＋ button,
  search, ⋮ menu (Select, grid/list, sort, Recently deleted, Settings). Long-press
  lifts a row: drag to reorder, or release to enter select mode (Pin / Favourite /
  Move / Delete).
* **Editor**: meta line (`dd/mm/yyyy, h:mm am | characters | notebook`), Title /
  Subtitle / Heading / Body / Note paragraph styles, bulleted / numbered / to-do
  lists with indent, undo/redo, Done, share, tap-to-edit.
* **Slash menu**: type `/` (anywhere after a space or at line start) for *Recently
  used* plus the full list: styles, lists, indent, alignment, divider, table, photos,
  doodle. Typing after `/` filters.
* **Format panel** (`Aa`): paragraph style, bold/italic/strike, highlight and text
  colours, underline, lists, indent, alignment, four divider styles, font, size
  (30–12), colour ring. Selecting text shows the quick bar (Bold, Background,
  Underline, Wavy, Text colour).
* **Add sheet** (＋): Photos, Camera, Doodle, Spreadsheet, Files, Scan documents
  (camera + contrast filter).
* **Tables**: grid with row handles, column handle, Enter/Tab navigation, cell colours
  and B/I/U/S bar.
* **Doodle**: ballpoint, pen, pencil, highlighter, eraser (stroke / precise / erase
  all) with width, opacity, tip sharpness, pressure, straight-line; colour picker
  (Grid and Ring); text boxes; region capture (rectangle / freehand / oval) with
  Insert; photos. Saved doodles are cropped, inserted into the note and
  **re-editable** by tapping them.
* **⋮ menu**: Find (highlighted matches, prev/next), Pin, Favourite, **Skins** (6
  colours × lines / grid / dots), Set reminder, Share, Move, Lock (PIN), Add to Home
  screen (not supported, shows a message), Settings, Delete.
* **Settings**: Cloud sync for Notes, Manage notifications, Slash commands toggle,
  Import from Notes, Recently deleted (30 days), version, About, Privacy.
* **Voice notes**: the mic records audio and inserts a playable audio block; those
  notes appear under *Audio summaries*.

## Cloud sync (TGCloud)

The app is offline-first: the store is always kept on the device. **Auto sync**
(in Settings → Cloud sync for Notes) makes it real cloud sync:

* The whole store — notes, trash, notebooks, settings and the base64 media records
  attached to blocks (images, doodles, voice notes) — is loaded from and saved to
  the bot's `notes_pro` endpoint.
* `tgcloud/endpoints/notes_pro.js` keeps the store in the additive `user_notes_pro`
  snapshot table (one row per user) and saves it with a compare-and-swap
  `expectedUpdatedAt`, like the classic Notes and Journal 2 endpoints. A stale write
  is refused instead of clobbering a newer copy.
* The payload is structurally validated and size-capped (≈850 KB serialized, ≤500
  notes, ≤500 blocks per note, ≤40 KB per block). The client re-sanitizes every
  block's inline HTML through `NotesProCore.normalizeStore` when it loads a store,
  so no second HTML sanitizer runs on the server (which would strip the app's own
  formatting classes).
* A divergent device copy is **never overwritten silently**: the device copy is kept
  and the sync sheet offers a **Resolve sync** control. Resolving backs up the
  replaced copy on the device (`shytphone-notes-pro.conflict-backup`) before it is
  replaced.
* With Auto sync off, nothing leaves the device.

## Data

All keys are account-scoped like the rest of the phone (`shytphone:user:<id>:` /
`shytphone:guest:`) and start with `shytphone-notes-pro.`:

* `shytphone-notes-pro.store` – notes, notebooks, trash, settings (JSON).
* `shytphone-notes-pro.media.<id>` – images, doodles (with editable strokes), files
  and voice notes.
* `shytphone-notes-pro.unsynced` – snapshot of the device copy while it diverges
  from the cloud (removed after a successful sync).
* `shytphone-notes-pro.conflict-backup` – the replaced copy when a sync conflict is
  resolved.

Photos are downscaled to 1280 px JPEG, files over 1.2 MB and voice notes over ~2.8 MB
are refused to keep the store small. Locked notes use a salted PBKDF2 PIN hash (the
PIN itself is never stored); this is an interface lock, not encryption.

## Tests

* `tests/notes-pro-core.test.js` – logic (13 cases).
* `tests/notes-pro-integration.test.js` – wiring, endpoint wiring, no remote code,
  every reference tap target present.

Run: `npm test` (or `node --test tests/notes-pro-core.test.js tests/notes-pro-integration.test.js`)
and `npm run check`.
