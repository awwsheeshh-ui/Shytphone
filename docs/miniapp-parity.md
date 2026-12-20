# Android → Mini App parity

Features that exist in the Android app (`awwsheeshh-ui/Sheesh-s-phone`) and were added to this Mini App, with the
bypass used where the Android implementation relied on native code. See also `docs/journal2.md` and `docs/REFOCUS.md`.

| Feature | Status | How it works in the Mini App |
|---|---|---|
| Notes Pro | Ported as-is | Same client (block editor, slash menu, tables, doodle, skins, locked notes); new endpoint `notes_pro` and additive table `user_notes_pro`. Auto sync loads/saves the whole store to the bot; a divergent device copy is kept and offered a resolve control. See `docs/NOTES_PRO.md`. |
| Journal 2 | Ported as-is | Same client; new endpoint `claude_journal2` and additive table `user_claude_journal2`. |
| Toolbox: Image Resizer / Image Compressor | Ported as-is | Canvas, runs fully in the page. |
| Toolbox: PDF Compressor | **Bypass** | Android used `PdfRenderer`. Here pdf.js is loaded on demand from jsDelivr, each page is rendered and re-encoded as JPEG, and `web/js/toolbox-pdf.js` writes a new PDF. Needs a network connection the first time. Result discarded if not smaller. |
| Saving files (Toolbox, backups, Journal 2 export, Gallery) | **Bypass** | Telegram WebViews cannot write to Downloads. `web/js/tg-compat.js` posts the file to the `send_file` endpoint and the bot sends it to the caller's own chat. Falls back to a browser download. |
| Re-Focus | **Partial / bypass** | UI ported. Android's app blocker is replaced by Focus Guard for apps inside Shytphone. See `docs/REFOCUS.md`. |
| Gallery Pro: favourites, albums, filter | Ported | Keyed by gallery item id; synced as a launcher preference (`shytphone-gallery-pro-v1`). |
| Gallery: import from device | **Bypass** | `<input type=file>` → downscale → `gallery_import` endpoint → stored in the same channel as bot uploads. |
| Gallery: share | **Bypass** | "Send" delivers the photos to the user's chat via `send_file`. |
| Backup & restore | **Bypass** | Android has native archives + Google Drive. Here: one JSON file of the account's device data, optional AES-256-GCM (PBKDF2-SHA256, 210k iterations), delivered via `send_file`; restore validates before writing. |
| Collapsible Settings groups | Ported | `organizeSettingsSections()`, safe to re-run. |

## Not ported (cannot work or out of scope for a Mini App)

| Android feature | Reason |
|---|---|
| Rumi AI / Claude Rumi / Gemini Rumi / Rumi2 on-device model (LiteRT-LM, ~2.4 GB Gemma) | Needs native inference and a multi-GB model in app storage. Not possible in a WebView. A cloud-backed version is a separate project (needs an API key and a privacy decision). |
| Orbies, BLUE and GREY floating mascots over other apps, Rumi overlay/bubble services | System overlay permission. The in-app floating companion already exists here. |
| Rumi Daily report, proactive nudges, exact alarms, boot receiver | Background scheduling. A Mini App only runs while open. |
| Native updater, signing, WorkManager auto-backup, Google Drive `appDataFolder` | Android packaging/OS services. |
| Music import via Storage Access Framework | The Mini App's Music already streams from the Telegram channel; local import needs persistent device storage. Candidate for a follow-up using IndexedDB. |
| Offline-first local storage / standalone platform bridge | The Mini App is intentionally account/cloud based. |
| Status bar theming, hardware back routing | Handled by Telegram's own header and `BackButton` (already used). |

## Deployment notes

- Run `npm run deploy` then `npm run migrate` (additive table only; `--safe` is enough).
- No new bot permissions are needed. `send_file` replies only to the verified caller; `gallery_import` posts to the
  existing storage channel the bot already administers.
- pdf.js is fetched from `cdn.jsdelivr.net` pinned to `4.10.38`. If you prefer no third-party fetch, vendor
  `pdf.min.mjs` and `pdf.worker.min.mjs` under `web/vendor/` and change `PDFJS_BASE` in `web/js/toolbox-pdf.js`.
