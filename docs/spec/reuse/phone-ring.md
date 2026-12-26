# phone-ring: what it adds (W-281, DT-67)

## `RingStart`
- Kind: Frame
- Asked: «the end of a pausa told when the page is hidden»; «runs on every signed-in page, draws nothing, only in the phone app»
- Found: BandStart passed over: it starts the band's run, with the owner and a clock from the server, and does not hear the address change; AppFrame used, it draws this in its `after`; usePausaPush used, its note is what is read; AppTimer passed over: it times the waits, for every browser; AppRoll passed over: it moves a row or a line on the page, hears no pausa; AsideSaid passed over: it says a toast on the page, not with the screen off; useInside passed over: it brings in late what a tap on a tile draws, hears no pausa; Go, PageSwipe passed over: they move between pages; SideArrows, SidewaysWheel passed over: they are a mouse's; SignOut passed over: a tap that ends the session; ScreenAsk passed over: it asks on the screen, here Android asks; ToastSlot passed over: words on the page, which nobody sees then; Page, PageHeader, ObjectPage, RollText passed over: they draw a page, this draws nothing
- Goes: nothing, because the gym's web push (`usePausaPush`) still rings in the browser, where the phone's hand is not
- For: the end of a pausa is heard with the screen off or on another page; no touch, but Android's question once
- Shows: nothing on the page; the phone's notification, «Pausa finita»
- Grows: no
- States: no hand: nothing runs; no pausa, or the gym on screen: no ring; no network: the phone rings all the same; refused by the user: silent, as today
- Also: nothing else waits for an end with the screen off
- Behind: the phone app's `Ring.java`; the gym's own note in the cache `pausa`; no data, no sync
