# Refocus Pro audit and redesign notes

## Preserved capability inventory

Refocus Pro retains the existing Re-Focus feature DNA and data contracts: Timer, Stopwatch and Pomodoro sessions; configurable focus and break lengths; tags; pause/resume and early-stop flows; strict mode; app selection by category; allowed-app access; Ultra Focus protections; recurring schedules with active days, breaks and alarm posters; daily app limits with emergency use and reminders; Shorts/Reels controls; website and Study Mode controls; split-screen, floating-window and uninstall protections; daily/weekly/monthly history; usage review with category filters and app classification; focus streaks; the Stamp Book camera, filters, borders and pages; permissions; backup and restore; native Refocus plugin calls; and the Telegram Mini App Focus Guard.

## Compatibility preserved

- `shytphone-refocus-v1` remains the authoritative UI state key and is normalized in place.
- `shytphone-refocus-web-v1` remains the web Focus Guard usage/away log key.
- Native calls continue through `Capacitor.Plugins.Refocus`.
- Web calls continue through `ShytphoneRefocusWeb` and `ShytphoneGuard`.
- Existing launcher route remains `refocus`, so deep links, recent apps and guard callbacks remain compatible.
- The existing tests cover duration/session math, schedule windows, native config payloads, persistence migration and launcher wiring.

## New product architecture

The product is now presented as four contextual workspaces rather than a conventional feature list:

- **Rhythm** — the daily home for focus progress, screen-time context, streaks and the next action.
- **Plan** — recurring focus windows, suggested schedules and schedule editing.
- **Review** — usage history, category breakdowns, trends and app-level review.
- **Guard** — persistent limits, short-form controls, website blocking and system protections.

The session, stamp camera, stamp book and permission flows remain full-screen contextual modes. The user-facing labels and hierarchy were updated, while existing `data-act` routes and state transitions remain unchanged.

## Visual direction

Refocus Pro is intentionally not a reskin of the neon-on-black app. It uses a warm paper ground, ink-blue green, terracotta action color, serif editorial headings, compact utility labels, paper-like surfaces, hard offset shadows and a restrained bottom rail. The session view uses an ink-green immersive field with warm action controls. The new identity is consistent across empty states, sheets, controls, navigation, settings surfaces and full-screen focus modes.
