# worktree-agent-ab76c847a9fcfe1f2: what it adds (W-160, DT-40)

## `ExportForm`, `{W.download}`, `{W.copy}`
- Kind: Frame
- Asked: «a form that asks for a file of a type of entry between two days»; «a key that copies text or saves a file»
- Found: Field, Group, Key, FormError used, the form that was written in the page itself; SettingsForm, RackForm, UseRuleForm passed over: each saves by a server action and says «Salvato», this one saves nothing; PageSwipe, AppGo passed over: they move between pages; useHourKey passed over: the clock's key; SavedForm passed over: a write, gone while it runs; PickFile passed over: it takes a file in, this one gives one out; useAbout, useAboutFamily passed over: texts of the help; GoalForm passed over: it makes a goal; KeyToast, Banner passed over: a word over the page, and here what is said stands under the keys; Go passed over: the app's move to a page; BandAsk passed over: the band's file; icon passed over: «Scarica» was a word here already, and no drawing of the kit says «copy as text»
- Goes: the form «Un foglio per tipo» written in `profilo/page.tsx`
- For: a part of the user's own data out of the app, now and then: a type, what alone, two days, then one key
- Shows: the type, the thing, the two days, the two keys
- Grows: no
- States: a type with no thing: no «Solo»; the two days empty: every day; the first after the last: said, both keys off; nothing in the range: «Nessuna voce in questi giorni»; no network, or a copy refused: said, «Riprova»; it changes nothing, so nothing to undo
- Also: nothing else gives data out but «Scarica tutto», which stays whole (DT-40)
- Behind: core `readKindTable` with days and a thing, `readKindThings`, `readSetRows`; the same address, `/profilo/csv`
