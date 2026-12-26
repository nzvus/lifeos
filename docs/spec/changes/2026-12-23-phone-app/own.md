# The app of its own: opens at once, with no network, and rings (W-237 (6), W-281 (2)): the plan, 26 Dec

**The user's word:** 22 Dec «deve essere una vera e propria app in locale»; 26 Dec «Dovevamo fare l'app, cosa
stiamo facendo? […] 3 yc»: the parts that do not touch the week of Oggi in Chrome, now. The rest of version one's order stays.
**Decided** (no new choice of model or word): ADR-0070 (the store, the outbox, the joins), ADR-0069 (the window), DT-67, Q-647 (a), Q-683 (a).

## Today (read in the code)
- The app is a window on the site. With no network it shows one line and «Riprova» (`offline.html`).
- Oggi from the device exists and is off: the only way on is the address `/oggi?locale=oggi`, and the app has no
  address bar (`packages/app/src/device/start.ts` `turn`).
- `installed()` is true only in a window installed from Chrome (`display-mode: standalone`). Whether the app's web view
  answers no, and runs the service worker, is **not tried yet**: first thing to see.
- The day drawn ahead refuses the app: `window.Capacitor` in `painted.ts` `guard`. Chrome never has that object.
- A pausa's end does not ring with the screen off: a web view has no web push (`pausa-push.ts` `subscribe`).

## What to build, in this order
1. **See it work as it is:** on the simulated phone, today's app sent to `/oggi?locale=oggi`: the service worker, the store, flight mode, a start from shut.
2. **The switch:** one row in Impostazioni, off, drawn only where the new app says it can (a hand of its own beside
   `Band`), so an older app and every browser see nothing. The kit's `Field`, as «Tema». On and off go through the two addresses that exist: nothing new in `device/`.
3. **The drawn day in the app:** `window.Capacitor` out of `guard`. In Chrome the page does the same, that object being absent there.
4. **The words:** `i18n/device.ts` says «Chrome» in four lines; in the app they say «lifeos».
5. **The ring:** `Ring.java`: `setAlarmClock` (the only call Android never holds back while the phone sleeps), a receiver, one
   notification with sound and buzz. **No line of the gym changes:** the gym already keeps the running pausa's end and its page
   in the cache `pausa` (`/__pausa-state`), for the service worker. A piece only the app loads reads it when the page
   hides or the address changes, and books; back on the gym's page it cancels, since the page beeps by itself. It asks for the notification permission on the gym's page.
6. **Seen on the simulated phone:** flight mode, a day logged, network back, both databases equal row by row; Chrome and
   the app on one phone, both offline, both writing; the start's time beside today's, seven turns each.
7. **The user's page**, in Italian, and the file. They install it.

**Step 1 seen, 26 Dec** (simulated phone, web view 133, made-up account, today's app and site): the switch works as it is. The web
view answers `browser`, not `standalone`; the service worker, the caches and the store (20 tables) stand; with the site out of
reach and the app started from shut, Oggi opens from the device. `navigator.onLine` said true in flight mode there: the app lacked `ACCESS_NETWORK_STATE`; with it, false.

**Steps 2, 3, 4 written** (6445fd7b), seen below. The row is drawn where the app has the ring's hand (`ring.ts`), so no hand of its own.
**Updates:** the pages come from the site, kept anew by the service worker at an opening with network; only a new hand needs a new file.

**Seen, 26 Dec, evening** (the same phone, the new app and site):
- Installed over the old one: sign-in and store kept. The row in Profilo turns off and on; Chrome has no such row.
- No network: three changes kept through a start from shut, sent by themselves once it was back; 20 tables, 5.230 rows equal.
- Chrome and the app both without network, one glass there and two here: then both equal to the server, 5.236 rows. Not tried: both changing the same row (Q-647 (a) has its tests).
- The ring, by the gym's note put there by hand: Android asks once; no ring on the gym's page; screen off, home and the app
  killed: heard as a notification, a tap opens the note's page.
- The ring, by a real session in the gym (a scheda started, sets done, its pausa shortened): booked at its very end when the screen
  goes off, heard 9 ms after it, taken away back on the gym's page; booked too when the page is left with the pausa running and with
  the app killed, the tap opening that session. Finished in mid-pausa: nothing booked. A phone asleep: Android refuses its
  deep sleep while the alarm is booked (`force-idle` stops at INACTIVE), and it came on time.
- The file with the user's key, minified (version 26122620), over the one of 23 Dec: sign-in kept, the row drawn (so R8 keeps `Ring`),
  Oggi from shut in flight mode, the ring heard with the app killed, its tap opening the session; no crash. Not tried: the
  band's file still chosen after the update (none was chosen there); sound and buzz by ear. The simulator tears pages as they scroll,
  in its Chrome just the same: its graphics, not the app's.
- The start from the tap, 7 turns each, middle (least to most): first drawing 561 ms (509 to 1.132) from the device, 834 (602 to
  1.254) from the site; all loaded 565 against 626. The site here is a server on the same computer, so its network costs nothing: on a real phone the gap should be wider (guess).
- **Found:** a phone cut off as it writes can leave the service worker's cache broken; `/oggi` then fails with the network
  there too, for ever. The app mends it (`MainActivity` 6; the broken cache is kept, `broken.tar`, `break.sh`).
  **For a later job:** `sw.js` `day` and `file` should fall back to the network when a cache cannot be read: Chrome's Oggi has the same fault.

## Two stores on one phone
The app's store and Chrome's are two devices to the server, each with its own id and outbox. Both send; what both
changed is joined by Q-647 (a). Offline they can differ until each has been opened with network; after that they are equal. To be **shown** in 6, not assumed.

## Going back
Android refuses an older file over a newer one, and taking the app off deletes its store **with what was not sent**. So the way
back is the switch, off, in the same app: it sends what waits (`leave.ts`). The page must say: never uninstall before «tutto è inviato».

## Waits for the trial's end
The switch on by itself for everybody · Oggi in Chrome turned off · any change of how `device/` acts in Chrome · migrations and data
scripts · the gym, the Elenco and the other pages on the device · emptying the device for a new owner · the reminder and the alarm (W-281 (3), (4)).

## Decided by Claude
1. The ring reads the gym's own note instead of a call added to the gym (the gym is another lead's). Undo: a call in `pausa-push.ts` `keep`.
2. `setAlarmClock`, though it shows the clock's sign in the bar for the pausa's minutes. Undo: `setExactAndAllowWhileIdle`, which Android may hold back.
3. The row is drawn where `ring.ts`'s hand is, not by a hand of its own: the first app with one has both. Undo: a hand `Own`.
4. A broken cache is mended by the app, as `sw.js` is the trial's. Undo: take `MEND` out once `sw.js` falls back.
