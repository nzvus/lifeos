# Study, 22 Dec 2026: the app installed on the phone and the PC, from one code

His words: «il prima possibile, deve essere una vera e propria app in locale che posso installare sia sul PC che sul telefono, ovunque». Read only; nothing built.

## The answer
- It installs today on both devices with no code: the manifest and icons pass Chrome's criteria. What
  he gets is an icon and its own window, **not** a local app: with no network Chrome shows its own
  «offline» page, because all 35 pages are drawn by the server.
- The first honest «app in locale» is the path's step 7 (Oggi drawn on the device). Nothing shorter
  exists: steps 5, 6, 7 stay first. The one change of order: the phone shell (step 11) moves up to
  right after 7, which the plan allows («it can move before 9 if he asks», proposal:411).
- The path's picks hold against the evidence: Capacitor for the phone; on the PC the same app
  installed from Chrome, no second shell.

## 1. Decided already (deciding lines)
- ADR-0070 (`docs/decisions/0070-…md`:123-126): «`packages/app` runs `core` on PGlite (OPFS, in a
  worker) in both shells — the browser and Capacitor. Every verb writes on the device and adds its
  command to an outbox»; amended :175-178: the outbox carries rows, not commands (Q-570 (a)).
- ADR-0069 (`0069-…md`:31-32): «Capacitor around the kit as it is … Free; installed by cable (`adb`).
  A free plugin reads Health Connect»; :78-79 «A's store is OPFS in a worker, never IndexedDB».
  Refused there with reasons: SQLite (B, fallback only), React Native (C), «stay a web app» (D),
  Electric / PowerSync / Zero (:53-55).
- The path, `changes/archive/2026-12-13-rethink/proposal.md`: step 6 :395 (the app holds his data:
  worker, sign-in, first load, outbox, one sync route); step 7 :396 (Oggi in the app, the loader
  rewritten as a place over the doors); step 10 :399 (the server down to auth, sync, health, tempi
  and the static app); step 11 :400 (Capacitor, «installed by cable beside the browser», trial 3
  sign-in in the web view, trial 5 a week of steps); :411 «the phone shell (11) after the app is whole
  — it can move before 9 if he asks»; folders :275-276 (`shells/web` «the app built static + routes»,
  `shells/phone` Capacitor).
- ROADMAP.md:14-17 steps 0-4 done; :19-22 «Next»: steps 6 and 7 for acqua alone on his phone;
  :23 step 5 started (Q-600 (a)), the phone's tables counted against the server's until 25 Dec.
- Open changes: `2026-12-18-acqua-local` tasks 0-8 done, 9 open only for the 7 days' count
  (tasks.md:301-307); `2026-12-19-read-door` tasks 4 and 7 open; `2026-12-13-send-changed` tasks 5
  and 7 open, and its code leaves at step 10 (DT-62).
- Q-585 (a): the store is on only in a browser opened once with the switch link; «the computer
  stays as today». Q-555 (a): the pausa's end is a server push through a service worker.

## 2. What exists (code)
- Manifest: `shells/web/src/app/manifest.ts` — name, `start_url: /oggi`, `display: standalone`,
  PNG icons 192, 512 and a maskable 512 (`shells/web/public/`). Linked by Next from the file name.
- Service worker: `shells/web/public/sw.js`, 68 lines: `push` and `notificationclick` only, **no
  `fetch` handler, no cache of pages**; registered only when a gym pausa subscribes
  (`features/training/pausa-push.ts:48`), not from the layout.
- Local store: `packages/app/src/device/` (worker.ts, device.ts, hold.ts, asks.ts; 1.586 lines with
  tests): PGlite on OPFS in a worker, all his rows loaded once (`/api/sync/load`), outbox and
  `/api/sync`, `navigator.storage.persist()` asked by the page (start.ts:87). Off unless the switch
  link was opened (start.ts:29-34). It answers 6 asks, all the water box's (asks.ts:51-57).
- Needs the server: every page (35 `page.tsx`, all server-drawn) and every action (115 exported
  functions in 27 `"use server"` files, counted today); only the water box's read and writes run
  on the device.
- Chrome on this PC: `google-chrome-stable` 159; Brave present too.
- Installable today: yes by Chrome's list (HTTPS, name, 192 and 512 icons, start_url, display);
  a service worker is not required since Chrome 108 (mobile) and 112 (desktop). Phone: a WebAPK
  (icon in the launcher, own window). PC: «Install» in Chrome, own window and a launcher entry.
  Offline on both: Chrome's default «You are offline» page. Not seen: the live manifest, whether
  he installed it already.

## 3. Missing for «una vera app in locale»
| Missing | Step | Size | Waits on |
|---|---|---|---|
| The read door's end | 5 | 2 tasks | the 25 Dec count |
| Every verb on the device, not 6 asks; sign-in kept with no network; an older device meeting a newer schema; the dump file on the device | 6 (rest) | medium | step 5 |
| Oggi drawn on the device (the Oggi folder: 9 pages, 4.739 lines) | 7 | large | 6 |
| **A service worker that keeps the app's shell and the engine's files (16 MB) so it opens with no network** | **named by no step: found gap; put in 7** | small | 7's client page |
| The store on in the PC's browser | 6 (the switch exists) | none | his link, once |
| The other places (Elenco, gym session, Profilo, the adds) | 8, 9 | large | 7 |
| The app as static files; actions out | 10 | medium | 9 |
| The phone shell: APK, Health Connect, local notifications | 11 | small | trial 3, a client Oggi |

## 4. The ways to package
| | Web app installed (Chrome) | Trusted Web Activity | Capacitor 9 (the pick, phone) | Tauri 2 |
|---|---|---|---|---|
| Store | OPFS in Chrome; kept if `persist()` is granted (installed helps), else best-effort; clearing Chrome's site data wipes it | Chrome's own, same as the web app (inferred) | the app's own web view (WebView 109+ has sync handles); our trials passed 13 Dec; cleared only with the app's data | Android: same web view. Linux: WebKitGTK, one probe found no OPFS; PGlite's OPFS mode is not for WebKit |
| Health Connect | none (no web API found) | only by native code beside it and a message bridge | plugins exist (steps, sleep, heart rate, weight) | no plugin found: Kotlin by hand |
| Screen off | Web Push only (a server); Notification Triggers ended; periodic sync at the browser's will | as the web app | local notifications (exact alarm), a background runner every 15 min or more | a third-party 0.x plugin |
| Updates | each deploy, by itself | each deploy | bundled: a new APK; or the shell loads the deployed app | a new build |
| Install | Chrome menu; no store, no account | a signed APK, asset links | APK by `adb` | APK; AppImage or AUR |
| Server components, actions | all run (it is the site) | all run | bundled needs a static export: no server actions, cookies, proxy | static export only |
| Cost | 0 | 0 | 0 | 0, plus Rust and the NDK |
Android developer verification: starts 30 Sep 2026 in four countries, global in 2027; an install by
`adb` is exempt; a free limited account exists (50 devices) and an «advanced flow»; a web app
installed by Chrome is not an APK of ours (no official line on it). So the cable install stays open.
The PC: Chrome's installed web app is the tried ground (step 0 passed in Chrome 159); Tauri on
Linux would move the store to an engine where it is not known to open. Known flaw: on Wayland the
installed window may group under the browser's icon (open thread, last seen Oct 2025).

## 5. The order
1. **Today, no code:** install from Chrome on both. Online only; the water box local on the phone.
2. **Steps 5 and 6's rest, then 7 + the offline service worker:** the first local app. Offline: open
   Oggi, log and change what Oggi holds, sent later. Not offline: Elenco, the gym session, Profilo,
   sign-in the first time. Test: the phone in flight mode, a day logged, both sides equal after.
3. **Step 11 moved up:** the Capacitor shell. Before step 10 it cannot be bundled (the app is not
   static yet), so it loads the deployed app and the service worker keeps it; bundling is decided
   again at step 10. Capacitor calls that mode «not intended for production»: a trial settles it
   (trial 3 sign-in, the bridge on the deployed origin, the store kept), else the shell waits for 10.
4. Steps 8, 9, 10 as written, each checked in both shells.
Cost of moving 11 up: one more check per later step (the phone shell), and the shell's start
rebuilt once at step 10. Nothing is written twice.

## What the shell must allow for the band (the band study decides the route)
Health Connect needs a native shell: its permissions in the manifest (each series, background read,
history beyond 30 days), a privacy-rationale screen, a plugin; whether a sideloaded app gets the
permission screen is to prototype first. A file import needs nothing native: a file input works in
the web app; on the PC Chrome can keep a handle to a file it was once given.

## Decided here (each with its undo)
- Capacitor and Chrome's installed web app stay; no Tauri, no TWA. Undo: a trial of Tauri on Arch.
- The offline service worker belongs to step 7. Undo: move the row to step 10.
- No cached copy of the server's Oggi as a stopgap: thrown away at step 7. Undo: ask for it.

## Not seen
The live manifest and whether the app is installed already; the Capacitor bridge on a remote
origin; a service worker inside the web view; who signs a WebAPK; the review files of 13 and 18 Dec
(on the other computer); the web pages were read through a summarising fetch: quotes to re-check.

## Sources (opened by the two researchers)
web.dev/articles/install-criteria, /persistent-storage, /webapks · developer.chrome.com/blog/
update-install-criteria, /default-offline · developer.android.com/developer-verification/guides/faq
· nextjs.org/docs/app/guides/static-exports · capacitorjs.com/docs/guides/storage · github.com/
Cap-go/capacitor-health · v2.tauri.app/start/frontend/nextjs · pglite.dev/docs/filesystems
