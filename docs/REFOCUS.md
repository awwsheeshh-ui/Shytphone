# Re-Focus (Focus Guard in the Telegram Mini App)

Personal focus app ported from the Android app (Sheesh's Phone). UI: `web/js/refocus.js` + `web/css/refocus.css`
(identical to Android). Enforcement: `web/js/refocus-web.js`, which implements the same `Refocus` plugin contract
the UI already speaks, using only what a Mini App can do.

## What works here

- **Focus**: goal ring, Timer / Stopwatch / Pomodoro sessions, breaks, strict mode ("Giving up early?"), tags, streak.
- **History / Stats / Stamp Book / Schedule / Blocks**: unchanged UI and storage (`localStorage`, per account).
- **Focus Guard** (the Mini App replacement for the Android accessibility blocker). Apps are the apps *inside
  Shytphone* (`shytphone.<route>`, e.g. `shytphone.browser`). Opening one while a session, an active schedule or a spent
  daily limit blocks it shows a guard card instead of opening it. A schedule that starts while a blocked app is open
  closes it (15 s tick).
- **Real usage numbers** for Stats and limits: time spent in each Shytphone app, measured from the app open/close events
  (`ShytphoneActivity`, `app.opened` / `app.home`).
- **Leave detection**: if the Mini App is hidden (Telegram `deactivated`, or `visibilitychange`) during a running session, you are told
  on return how long you were away. Haptic feedback is used when Telegram provides it.
- **Closing confirmation** during a strict session (`enableClosingConfirmation`).

## What cannot work (and why)

| Android feature | Why it is not possible in a Mini App |
|---|---|
| Blocking other Android apps (Instagram, YouTube, ...) | Needs an Accessibility service; a web page cannot observe or control other apps. |
| Screen time of other apps | Needs UsageStats permission. Only Shytphone's own apps are measured. |
| Block Shorts/Reels, websites, adult content, split screen, floating window | Read other apps' view trees via Accessibility. The settings are stored but have nothing to enforce. |
| Uninstall protection, notification silencing, home-screen block | Device admin / notification listener / launcher role. |
| Alarm-style reminders while the phone is idle | No background execution in a Mini App. |

The Permissions screen says this plainly instead of showing switches that do nothing.

## Storage

`shytphone-refocus-v1`-style data used by the UI is unchanged. Usage and away logs for Focus Guard are in
`shytphone-refocus-web-v1` (45 days kept). Both are covered by Settings → Backup & restore.
