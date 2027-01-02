# Delta — 2026-12-23-phone-app

Merged at the archive, after the 7 mornings.

## ADDED
- **DT-67** (domains/data.md, Z2; ADR-0069) **The phone's app is a window on the site, and few calls.** WHEN
  the app opens THEN it loads the deployed site's Oggi, and only that origin; another site opens in the
  browser. WHEN there is no network THEN it says so in one line, with «Riprova». WHEN a page asks for the band
  THEN the app reads the one file the user chose, from a copy checked whole, and answers rows or a reason,
  never a half read; nothing leaves the phone by it. A call is never changed, only added to. WHEN the app is
  shut THEN nothing of it runs, but the ring of a pausa already booked. WHEN a pausa runs and the gym is not on screen
  THEN the phone rings at its end, the screen off and the app shut too, and a tap opens that session; WHEN it ends sooner
  or the gym is back THEN nothing rings. WHEN the app has the ring's hand THEN Impostazioni has «Oggi su questo
  telefono», off until the user turns it on; off sends what waits first. WHEN the user turned on «Giornata
  sulla smartband» (off as it comes) and lifeos is left THEN the whole day goes as one message, by Gadgetbridge, to lifeos's app on the band, only if
  something in it changed, never from 23:00 to 07:00; off stops all of it at once; no screen says it arrived. [ADR-0069, ADR-0070; W-233, W-237, W-281]

## MODIFIED
- **BD-44** (domains/body.md, Z2) The band's steps and nights enter by the file Gadgetbridge writes on the
  phone, read by the app when it is opened (DT-67); Health Connect is kept as an idea for a second device.
  [BODY-32, BODY-28; Q-624 (a); W-233]
