# Activities, rethought — a study before any build (his §284, 24 Nov)

Draft by Claude, for his pick (CLAUDE.md rule 1: a model change). It cites, it never decides; the
questions are Q-42…Q-45 in `BACKLOG.md`. Nothing here is built.

## 0. His words this study answers
- **§284 (24 Nov):** the sessions «le rivedrei completamente… più dati, più grafici, le singole
  serie e ripetizioni… non così semplicemente… selezioni intelligenti, un po' di olap… come per i
  pasti… astrarre per le attività… i consumi nel tempo, come influiscono sulla giornata (caffeina e
  altri composti), collegato all'alimentazione, al recupero, alle proteine, alla creatina, al
  sonno, all'andamento passato e futuro… cambiare molto le attività e i percorsi».
- **§108 (20 Nov):** «un refactoring delle attività in generale, esercizi, percorsi, monitoraggio del
  movimento (… sedentarietà della giornata, settimana, mese…)» → reframe §12 (movement windows).
- **§110 → reframe §14 (20 Nov, his «yc»):** the timeline holds **voci** and **signals** (caffeine
  left, creatine stores, daylight, movement density), each signal a lane beside the rail.
- **§251 (24 Nov):** activities «hanno entrambi, o un misto»: a voto and an andamento.
- **§272:** no fact twice, grow what is there, tiles only, innovate (memory dense-instruments).

## 1. What exists (his data and the spec)
- **Data:** 1 013 sets, 1 378 with a load, 86 with RIR, 624 with a start time (so the rest before
  each set), warm-up flags, sides, cardio distance · speed · incline (ATT-21…24; `training_sets`).
  Exercises carry movement · equipment · sides · muscles (ATT-44); e1RM per exercise (ATT-43, ◐).
- **Instruments already decided** (bars-study §22.9): reach per set (load × reps, the last time as
  a ghost, the record a notch, planned sets hatched, warm-up shaded, rest as the gap), the session
  on its own rail, sets per muscle against 10–20 a week (TR-25), e1RM trend (TR-24); drill session
  → exercise → set; compare with last time; filter by muscle (○).
- **Movement** (reframe §12): windows of time, measured or estimated; an activity *details* its
  window, never adds to it (BODY-31); sedentary time per day · week · month.
- **Signals** (reframe §14): caffeine left (FD-61), creatine stores (FD-63), daylight, weather,
  movement density — derived from voci, one lane look, a registry entry each (PRD-03).

## 2. The abstraction: an activity is built like a pasto
| | pasto (built) | attività (proposed) |
|---|---|---|
| its lines | ingredienti, each an amount | esercizi (sets: reps × load, time, RIR) · tratti of a percorso (distance, time) · nothing for passi |
| what lines add up to | nutrienti (kcal, macros, micros) | **lavoro**: volume, sets per muscle, e1RM, time under effort, distance, energy (E4a) |
| judged by | voto per criteria (densità, limiti…) | voto per criteria (progressione, sforzo, volume, recuperi; for a percorso: ritmo, costanza) |
| the saved one | pasto salvato + varianti | **scheda** (gym) · **percorso** (route) + varianti — «Parti da» |
| over time | andamento of the day's food | andamento per esercizio, per muscolo, per percorso |
| its place in time | a meal role | a **window** of movement (reframe §12) |
One model (MOD-02): a registry entry says what a line is and how lines add up; the box, the
instruments and the cuts are the same for every activity (gym, run, walk, ride, chores, steps).

## 3. The session's instrument, as a cube (his «olap»)
Measures: volume · reps · load · e1RM · RIR · rest · time · energy. Dimensions:
**set** (in order) × **esercizio** × **muscolo** × **time in the session** × **sessions over
time** (this one, the last one of this scheda, 4 / 12 weeks). One tile, cut by pivot chips:
- **Le serie** (default): each set a bar on the session's own clock — length = load × reps, a ghost
  of last time behind it, a notch at the record, the rest as the gap, warm-up shaded, planned hatched.
- **Per esercizio**: one row each, its sets as small bars, e1RM against its trend (↑ ↓ =).
- **Per muscolo**: a body map or bars of sets per muscle, the week's 10–20 band behind.
- **Nel tempo**: the same measure over 4 / 12 weeks (e1RM, volume, sets per muscle).
- **Confronta**: this ↔ last time of this scheda, set by set.
«Selezioni intelligenti»: a tap on an exercise, a muscle or a set lights it in every cut (as a
food lights in every bar of a meal, A4); the chip opens on the cut that says most today (a record
→ Per esercizio; a muscle under its band → Per muscolo).

## 4. The effects over time (his «consumi nel tempo»)
Each voce is read **in its context**: the signals at its time (reframe §14). For a session:
caffeine in the body at the start, protein in the 4 h before and after, creatine stores, last
night's sleep, each muscle's recovery since its last load; for a night: caffeine left at bed,
the evening session, the last meal. Drawn two ways, one engine (MOD-53 contesto):
- on the **day**, the signals as lanes beside the rail — the past measured, the future projected
  from the previsti (a planned coffee's curve dashed);
- in a voce's **open box**, one row of tiles «al momento»: each signal's value at its time, judged.
Past and future: the same lanes over a week (a signal's andamento) and ahead (the plan's effect).

## 5. Percorsi and movement
A percorso is an activity with tratti; a trip on the day details its movement window; steps are
readings of windows (reframe §12). Its box: the route's drawing, distance · time, the windows it
covers; its andamento: times and pace per route.

## 6. The questions (his to settle; recommended first)
- **Q-42** The model: (a) one *attività* family built like the pasto — lines, what they add up to,
  voto, saved scheda · percorso with varianti, movement windows below; (b) keep session, trip and
  steps as separate types sharing only the box; (c) everything only as movement windows.
- **Q-43** The session's instrument: (a) one tile with pivot chips over the cube (§3); (b) levels
  only (a tap goes to the next cut); (c) one tile per cut, side by side.
- **Q-44** The effects: (a) one context engine drawn twice — lanes on the day, «al momento» tiles in
  a voce; (b) only the lanes on the day; (c) only inside each voce.
- **Q-45** The order: (a) spec first (this study → delta), then the session on the branch with
  photos, then percorsi and passi, then the lanes; (b) the lanes first; (c) all designed before any
  build. Passi and come stai wait for Q-42 (passi is an activity).
