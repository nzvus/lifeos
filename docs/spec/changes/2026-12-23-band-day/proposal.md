# Change 2026-12-23-band-day — a day the band counted is one entry, and the app reads it

**Status:** opened 23 Dec by the Lead's job on pull request #658, on the user's answers of the same
day (Q-657 (a), Q-658 (a), W-256). No migration, no real data written, no route, no look changed.
**Zoom:** Z2 (what a day of steps, a night and the body's day are in the tables: `domains/body.md`
BD-40, BD-44; `model.md` MOD-11, MOD-12, MOD-54).
**ORCA cells:** OBJ-89 `vitals` gets its Italian name. Read, not changed: OBJ-83 «passi»,
OBJ-85 «sonno della notte».
**Premises checked:** § «Rests on», each with its file or its count.

## Why (the user's words, with their place)
- W-233: «Inserire automaticamente i dati di sonno e tutti gli altri, i passi e tutte le altre
  attività»; «sincronizzato ogni tot col telefono … direttamente, senza pesare sulle request, su
  accessi, velocità, db eccetera».
- W-256, answered 23 Dec «Yc», (a): one entry of Passi a day, its 24 hours in one value.
- Q-657 (a), 23 Dec: both ends of a typed night and the band's within 30 minutes → the band's times,
  the user's «Qualità»; further apart → the typed one, and the app says that the two differ.
- Q-658 (a), 23 Dec: «Parametri vitali», «Battito a riposo», «medio», «minimo», «massimo», «Stress
  (1–100)», «Ossigeno nel sangue»; in Sonno «profondo», «leggero», «REM», «sveglio».

## Rests on
- `entry_values` already holds text: the hours, the night's minutes and the seal go in one value,
  `bandRead`, declared `internal` in the registry (`core/kinds/entry-types.ts`). No column is added.
- A full day is 13 rows, 14 with «Qualità» (`core/band/write.db.test.ts`): steps 1 + 2, the night
  1 + 1, the body's day 1 + 7.
- A row is the band's when it holds that value, so a day the band never wrote is read by the same
  rows as before; each costs an empty «{}» or a null more, and a save no statement more.

## Decided here (Claude or the Lead; each undone by reverting its file)
1. **Steps, by the Lead:** a typed reading with an hour sets the count at that moment and the band's
   later hours go on from it; a typed count with no hour is the day's total, alone, where the
   typed ones by themselves read it (what they say with no band stays the rule); none typed, the
   band's. It replaces «the band's alone».
2. **A correction on the band's row is the user's own reading beside it**, at the minute it is
   typed, with no hour on another day (`core/entries/beside.ts`). The band's row goes on. A typed
   count with no hour already there is changed instead. On a day gone by, where a reading typed at
   an hour holds as much, the correction takes the day's last minute, or it would not be read.
   A night's correction stays on the band's row: beside it, one under 30 minutes would lose to the
   band by Q-657 (a). A time whose minute did not change keeps its seconds and corrects nothing.
3. **A device's value has confidence 1** (MOD-12): it is counted, as a weigh-in is weighed; the same
   count read off the wrist and typed is 1 already; under 1 the app calls a value an estimate.
4. **A fact of a day more than 28 days back is refused** by `putBand`: the bin forgets after 30, and
   a night the user deleted must not come back.
5. **Two bands keep each their own rows**: a print of the band's key is in the seal, and a fact takes
   its own row first. A night read whole over its pieces keeps the «Qualità» said on one of them;
   where two have one, both rows stay.
6. **A typed piece under 3 hours outside the band's night is a nap**, left out when the two nights
   are compared (`NAP_UNDER_MS`): longer, it may be half of a night the band missed.
