# Change 2026-12-23-phone-app — lifeos as a small app on the phone, with the hand that reads the band

**Status:** opened 23 Dec on the user's yes to `fleet/research_notes/P-120/ecosystem.md`, question 2 (a).
Built up to the file to install. Nothing is on the phone until the user puts it there (`install.md`).
**Zoom:** Z2 (where the app runs and who reads the band: `domains/data.md`, `domains/body.md` BD-44).
No page, look or word of the site changes.
**ORCA cells:** none. The band's rows and what they become are #658's.
**Premises checked:** § below, each with its file or its source.

## Why (the user's words)
- 22 Dec (W-233, W-237): «deve essere una vera e propria app in locale che posso installare sia sul PC che
  sul telefono».
- 23 Dec, 10:30 (W-233): «Per lo smartband, vorrei fosse sincronizzato ogni tot col telefono,
  sostanzialmentr integrare qualsiasi cosa di mi fit in lifeos, direttamente, senza pesare sulle request, su
  accessi, velocotà, db eccetera.»
- 23 Dec, their «Yc» to `ecosystem.md`: «now, small: the same pages in our own app, plus the hand that reads
  the band. Pages with no network come later, inside the same app. … You install it with the cable, and sign
  in once.» It moves the app before A2 and A3 (it was after them, Q-626 (a)).

## The lines it rests on
- ADR-0069: «The shell is a web view: the kit's HTML and CSS are kept whole. Free; installed by cable (`adb`).»
- `archive/2026-12-22-studies/app.md`: «Before step 10 it cannot be bundled (the app is not static yet), so it
  loads the deployed app … Capacitor calls that mode «not intended for production»: a trial settles it
  (trial 3 sign-in, the bridge on the deployed origin, the store kept), else the shell waits for 10.»
- `ecosystem.md`, part 5, step 3, judged by: «last night there on 7 mornings of 7, within a minute of opening;
  the sign-in holds; the file read by itself; the phone's battery page before and after».
- `ecosystem-road.md` B4: the export is «Not atomic … A reader can see a half file.» So the hand reads a copy,
  and checks it whole first.

## What
1. `shells/phone`: Capacitor 9.2.1's window on `https://lifeos-8ezd.vercel.app/oggi`. Its id is
   `dev.lifeos.app`, for good. Other sites open in the phone's browser. With no network, one line and «Riprova».
2. `Band.java`, one plugin of ours, three calls (`shells/phone/band.ts` has their types):
   - `choose()`: the phone's file picker, once; the permission is kept.
   - `rows()`: the file copied to the app's cache, checked (`PRAGMA quick_check`), opened read-only by
     Android's own SQLite, the page's queries run, the copy deleted.
   - `ask()`: Gadgetbridge asked to fetch from the band, then to write its file; which of the two it did.
3. `shells/phone/build`: one command that makes the signed file, on the desktop, where Android's SDK is.

## The call the page makes (for the Builder of `features/band-door`)
```ts
const hand = window.Capacitor?.Plugins?.Band;        // absent in a browser
if (!hand) return;
await hand.choose();                                 // once, from a tap
const asked = await hand.ask();                      // {ok, synced: "yes"|"silent", wrote: "yes"|"failed"|"silent", ms}
const read = await hand.rows({ queries: { minutes: `${bandQuery("minutes")} where "TIMESTAMP" >= ${from}` } });
if (!read.ok) return say(read.reason);               // none · missing · refused · cut · unreadable
const { columns, rows } = read.lists.minutes;        // or {error}: this query alone was wrong
const minutes = rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i]])));
```
`bandMissing` asks its columns the same way: `select name from pragma_table_info('XIAOMI_ACTIVITY_SAMPLE')`.

## Why `server.url`, which Capacitor does not want
Capacitor's page (capacitorjs.com/docs/config, opened 23 Dec): «Load an external URL in the Web View. This is
intended for use with live-reload servers. **This is not intended for use in production.**» It gives no reason.
The known ones, and why they do not stop us: a store refuses an app that is only a site (no store here); with
no network there is nothing to show (true today in Chrome too; A2 mends it for both); a site that is broken
into would hold the plugins (true: so the hand can only read the one file the user chose, and Gadgetbridge
be asked two things). The other way, the pages inside the app, needs a static app, which is step 10.

**When the site changes under an old app.** The pages are always today's: nothing to update for them. Only
the three calls can fall apart: the page finds the hand absent, or a reason it does not know, and goes on as
in a browser. So a call is never changed, only added to; a page that needs a newer app says so.
**When the site's address changes**, the app shows Vercel's error: a new file is needed.
**How it gets on the phone, and is updated** (23 Dec: the user is away from the desktop until 5 January):
`shells/phone/build` on the desktop, the file into `~/Syncthing/Notes/phone/`, a tap on it on the phone. No cable.
Android takes it over the old one when the certificate is the same («The system allows the update if the
certificates match», developer.android.com/studio/publish/app-signing) and `versionCode` is not lower
(…/publish/versioning); ours is the hour of the build, so it grows. The sign-in and the chosen file stay (seen,
«Seen»). Samsung's Auto Blocker, when on, refuses both the first time and an update (samsung.com, ANS10003636).
**2027:** Android will refuse apps by hand from a developer who is not registered, everywhere, no day said yet
(developer.android.com/developer-verification); free for up to 50 devices, no document asked, and `adb` stays free. Rare: only for `Band.java`, Capacitor or the icon.

## Lost in the app, against Chrome (read in the site's code)
| What | In the app | Where |
|---|---|---|
| **The end of a pausa with the screen off** | **does not ring**: a web view has no web push. Until step 4 (the wrist, W-233) a sessione of gym is better in Chrome. With the page on screen it beeps and buzzes as today | `pausa-push.ts` `subscribe`: no `PushManager`, returns null; seen: neither `PushManager` nor `Notification` there |
| «Esporta», the CSV | opens in the phone's browser, which has its own sign-in | `profilo/esporta/route.ts`; `MainActivity` 3 |
| The barcode, live | the camera opens; Android asks for it once. No code was read by it yet | `barcode-camera.ts` |
| The barcode, from a photo | works, the phone's picker | `BarcodeBox.tsx`, a file input with no `capture` |
| The device's store (OPFS) | works (ADR-0069, trials 1 and 2 on this phone); `persist()` answers no; it is **another store than Chrome's**: off until its link is opened in the app | `packages/app/src/device/start.ts` |
| The bars' icons | follow the phone's light or dark, not «Tema» of Profilo | Capacitor's `SystemBars` |

## Premises checked
- The session lasts 30 days and is renewed daily (`packages/core/src/auth/auth.ts:38`): opened once a month, it holds.
- `shells/*` are workspaces (`package.json`): the lock file sits in `shells/phone/android`, one level lower, so
  the site's `npm ci` never sees it. `npm query .workspace` lists the same four.
- Who may call the plugin: `MessageHandler.java` of Capacitor 9.2.1 listens by `addWebMessageListener` for the
  origins of `Bridge.setAllowedOriginRules`, ours and the offline page's, and refuses a frame inside the page.
- Gadgetbridge at 2b47cc83: `IntentApiReceiver.java` (the names, each behind a switch that is off),
  `DeviceReceiversManager.java:212` (it listens only while its service runs), `GB.java:747` (the answer to a
  fetch, also with nothing new: `XiaomiActivityFileFetcher.signalComplete`), `DatabaseExportWorker.kt` (written
  straight onto the file; the answer is sent after).

## Decided by Claude (each with its undo)
1. The id `dev.lifeos.app`. Undo: before the first install only.
2. Android 15 and later (`minSdk 35`): one phone, with 16. Undo: a number, and the bars by hand under it.
3. No template of Capacitor's: a dozen short files by hand, no Gradle wrapper, no pictures. Undo: `npx cap add android`.
4. No copy to Google (`allowBackup` off): the sign-in stays on the phone. Undo: the manifest's line.
5. `ask()` waits 20 s for each answer, and asks for the file even when the band is silent. Undo: two numbers.
6. An error of the site (404, 500) shows as it is, not as «no network». Undo: `MainActivity` 2.

7. What the bars show under them follows the phone's light and dark. Undo: `values-night/theme.xml`.

## Seen, 23 Dec (the desktop; Android 16 with no window, its web view 133, made-up data; all taken off after)
The signed file, 1.2 MB; it asks for the network, the camera, the vibration.
- It opens the site's sign-in page in 0.4 s to its first window; a 404 shows as it is; back goes back; another
  site opens in Chrome; in flight mode, from open and from shut, the line and «Riprova», which then works.
- On a server of the PC with a made-up account: the sign-in holds after the app is stopped by force one second
  after leaving it, and after an update. «Esporta» goes to Chrome.
- `rows()` on 30 days: 43.200 minutes, their sum equal to the file's (2.073.599), in 24 ms; a year, 525.600 minutes
  in 8 MB: copy 17, check 24, read 323 ms. That is a PC, not the phone. A file in WAL mode reads too. Cut at 60 %,
  empty, a text: «cut». Deleted: «missing»; back again: read, unasked. The choice survives a stop and an update.
- A page of another origin inside the page has no `Capacitor`; one of our own origin inside the page gets no answer.
- The real Gadgetbridge 2026.11.1 (F-Droid), in Italian, no band: with its four switches on, `ask()` had the file
  written in 0.7 and 1.0 s, and #658's four queries (`BAND_TABLES`) ran on that file. Its service not running, or not
  installed: «silent» after 20 s each, «absent» at once.
- With the app left: no service of ours, no alarm, no job.

**Not seen:** the user's phone, at all; the band's own answer to «fetch» (played by hand here); a web view of 140 or
more, where the page itself runs under the bars (the phone has 158); the time on the phone; its battery; the
sign-in after days.

## Not in this change
Pages with no network (A2, A3) · notifications and the wrist (step 4) · anything that runs with the app shut ·
the page that calls the hand, and what is written of the band (#658, the door) · Health Connect.

## Stop
**A:** passed 23 Dec (their «Yc», above). **B:** the user installs it and looks; 7 mornings, then kept or not.
