# Delta — 2026-12-13-rethink

Written in phase 3 (13 Dec); merged into the spec at stop C, after his word (Q-528…Q-533). Each row:
the ID, what changes, its zoom and ORCA cell, the step that builds it.

| ID | Change | Zoom · ORCA | Step |
|---|---|---|---|
| BD-31 | **Rewritten:** the week keeps its kcal (the goal's pace); its days share them by what each holds — a day with a sessione, planned or done, gets its cost (BD-13), the others less; protein the same every day; moving the sessione moves the food (Q-525 (a)). | Z3 engines · — | 1 |
| PL-61 | **Rewritten:** the day's targets come from Obiettivi's week (MOD-42), split by BD-31; a planned sessione changes them. «Rec»'s copy is history (done). | Z3 · — | 1 |
| MOD-30…MOD-36 | **Out:** ritmo, giornata tipo, ciclo, the blocco, «Applica il Piano» (W-192, Q-524 (a)). **New MOD-68:** a coming day is made like Oggi and is free: only previsto voci are stored (MOD-15); the app suggests (the next scheda by his Push/Pull, Legs when long overdue — PL-52; his usual — MOD-51; a saved day — MOD-14) and judges the planned day; nothing is placed by itself. An impegno is a voce of the «attività» type, back from away (DT-52). | Z2 model · OBJ-30, OBJ-31, OBJ-32 out | 8 |
| PL-01…03, PL-20…21, PL-30…33, PL-70…71 | **Out** with the old Piano. PL-10…13 (relative times), PL-40…44 (rewritten for previsti only), PL-50…52 (suggestions), PL-60, PL-62 stay. | Z3 · — | 8 |
| ORCA cells of OBJ-30/31/32 | **Out:** OBJ-30…32, ATT-46, ATT-47, ATT-92…94, ATT-124, ACT-38…40, REL-05, REL-29…34; ATT-143 «origine» keeps «dal Piano» only. | Z2 · listed | 8 |
| PRD-16 | **Built as one page:** il tempo is one place (day · week · month; the past solid, the future dashed and changed in place; the sessione opened from it) (Q-527 (a)). | Z1 · — | 7, 8 |
| PAT-03 | Piano, Oggi and Andamento are the same page of il tempo opened at another zoom and place; Obiettivi = il tempo with the goals as bounds on its reads (W-154). | Z4 · — | 8 |
| PAT-97 | «its ritmo as a tag» → «where it came from: a suggestion, a saved day, or this day only». | Z4 · ATT-143 | 8 |
| PAT-24 | `act(...)` holds every write (103 today), each verb also writing its command to the outbox. | Z3 · every ACT row | 4 |
| DT-60 | **Replaced by ADR-0070:** his data lives on each device he uses (PGlite on OPFS in a worker) and on the server, the copy of record, dumped daily. | Z5 shells · — | 6 |
| DT-62 | **Out** (ADR-0070: nothing is sent at a tap). | Z5 · — | 10 |
| product.md §3 | The words ritmo, ciclo, giornata tipo, blocco leave the screens' list; impegno joins. | Z1 · — | 8 |
| ADR-0019, ADR-0066 | Superseded by ADR-0070; ADR-0069 amended (its web part). | — | at stop C |
