# Rumi's Home

Rumi is the Shytphone companion. This update gives her a home app, a shared state manager, a central activity bus and one set of behaviour that drives both the app and the floating companion.

## Files

| File | Role |
| --- | --- |
| `web/js/rumi-events.js` | **Activity bus** (`window.ShytphoneActivity`). Apps `publish(source, type, detail)`; anything can `subscribe('music.*', fn)`. Also `watchAudio()` (play/pause/track/end events from any `<audio>`) and `watchBattery()` (real Battery Status API data). |
| `web/js/rumi-store.js` | **Shared state** (`window.ShytphoneRumi`): identity, personality, appearance, settings, quiet hours, memories, presence (awake / sleeping / hidden), history, live runtime (mood, activity, transient accessories). Persists per Telegram account. |
| `web/js/rumi-mind.js` | Personality (6 traits, 3 speaking styles, emoji switch), wording, occasional name use, transparent memory use, real-task helpers. Pure logic. |
| `web/js/rumi-director.js` | The one runtime that reacts to bus events and schedules spontaneous moments. Owns the shared interaction brain. Broadcasts reactions with `store.perform()`. |
| `web/js/companion-art.js` | Character art. Same body as before; now with per-instance ids, CSS-variable colours, accessory slots and 8 new expressions. |
| `web/js/rumi-wardrobe.js` | Accessory/outfit catalogue (hats, glasses, neck, outfits, headphones/earmuffs, bows). |
| `web/js/rumi-home.js` / `web/css/rumi.css` | Rumi's Home app: dashboard, Customize, Memories, Activities, Settings, Play. |
| `web/js/companion.js` | The existing floating companion, now a *view* of the shared store (no private settings/brain/random timer). |

## Data and privacy

* Everything is stored in `localStorage` under `shytphone:user:<id>:shytphone-rumi-v1` (or `shytphone:guest:`), the same account scoping as every other Shytphone app.
* It is **not** added to the cloud preference sync and nothing is sent to the server. Memories are never published on the bus or exposed to other apps.
* Rumi only remembers what is saved in Memories (or the name fields). Categories can be switched off, single memories edited or deleted, everything cleared, and exported/imported as JSON.
* Her message history shows what she said and what you did (this can include a task title she mentioned). It can be cleared in Settings or on Home.
* Notification titles/bodies are never read.

## Event catalogue

Published by real code today:

| Event | Published by | Reaction |
| --- | --- | --- |
| `app.opened {app}` / `app.home` | `openApp` / `closeApp` in `app.js` | activity label, curious in Settings, hello in Gallery, welcome-back after Browser, goodbye wave when leaving Rumi's Home |
| `music.started / resumed / paused / trackChanged / ended` | Music and Music v2 via `watchAudio` | headphones on, natural head-bob while playing (no beat detection is claimed), occasional dance, bubble on start/new song; stops on pause; headphones off on end |
| `todo.opened` | To-Do open | reminder about the real next task (overdue → today → upcoming → undated); never fabricated; 15-minute cooldown |
| `todo.created / completed` | `createTask` / `updateTask` | completed → celebration (bigger when the list is clear) |
| `todo.overdue {count,title}` | 60 s check of real due dates | playful teasing once per day; after 3 days ignored shows the cute 💢 mood, always with encouragement |
| `notes.saved`, `gallery.viewed`, `settings.changed` | Notes, Gallery viewer, phone settings | small reactions |
| `system.focusChanged`, `system.batterySaver` | notification-shade quick settings | Focus silences bubbles; battery saver makes her sleepy and calmer |
| `battery.status/changed {state,level}` | Battery Status API (when the device has it) | sleepy at ≤15 % and not charging, happy when charging |
| `game.started / won / lost` | Rumi's Star Catcher | cheers |
| `rumi.memorySaved`, `rumi.studioOpened` | Rumi's Home | blush / curious |

**Interface only (no app publishes these yet).** Rumi already listens, so the day an app publishes them she reacts with no further change, but nothing is simulated:

* `clock.alarm`, `clock.timerDone` – the Clock app has no alarms or timers.
* `calendar.upcoming {title}` – there is no Calendar app.
* `weather.updated {condition,tempC}` – there is no Weather app (rain/cold → scarf, sun → sunglasses when ready).
* `download.completed` – there is no downloads app.
* Games other than Star Catcher: publish `game.started/won/lost`.

The Activities screen shows each source honestly as live, listening, or interface-ready.

To integrate a new app: `window.ShytphoneActivity?.publish('myapp', 'something', { short: 'primitive details' })` and add a `case` in `rumi-director.js`.

## Adding accessories or expressions

`ShytCompanionArt.registerAccessory(category, id, { label, icon, hidesBow, parts: { head|band|neck|glasses|cups|outfit|back: ctx => '<svg fragment>' } })` — see `rumi-wardrobe.js`. Expressions are CSS layers keyed by `data-expr` in `companion.css` plus an entry in `EXPRESSION_META`.

## Settings

Enable Rumi, floating mode, activity reactions, random moments, bubbles, task reminders, sound effects (off by default), battery-friendly mode (also automatic on low battery / battery saver), message frequency, animation intensity, quiet hours (wraps past midnight; silences bubbles, reminders and dancing) and per-app reactions. The older Settings → Companion card controls the same shared values.

## Tests

`npm run check && npm test` — `tests/rumi.test.js` covers the store, memories, personality, director rules (music, tasks, quiet hours, sleeping, disabled sources), the bus, art/wardrobe and real-DOM integration with the launcher, To-Do and the floating companion. `tests/companion.test.js` was updated for the shared store.
