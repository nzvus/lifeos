# Andamento and monitoraggio — a study before any drawing (Q-38 (a), his «yc», 24 Nov)

A draft by Claude for his corrections; nothing here is decided until he picks (rule 1). No code.
It reads the spec that already exists (VIS-102 instruments, VIS-103 combinations, MOD-56 frames,
MOD-58 questions, `orca/attributes.md`), so it adds one rule, not a new vocabulary.

## 1. His words
- §251: «invece di mostrare un voto, mostriamo delle tile di andamento… "voto nel tempo" o… solo
  di "monitoraggio". i cibi… hanno quella del voto… le attività… hanno entrambi».
- §254: «both: anche pesata e sonno».
- §256: «non mi piacciono queste tile… non anno senso quelle barre… son fuori le tile… monitoraggio
  e andamento dovrebbero essere con tile piu intelligenti… uno studio generale… dove dovrebbero
  essere usate… e poi uniformare».
- Inbox, 24 Nov: the day's card «deve contare sia voti che andamenti per lo meno un andamento minimo
  che magari si espande altrove… con grafici diversi… qualcosa anche di bello da vedere… vari
  livelli di estensione e comportamenti con selezione intelligente».

## 2. Three words, kept apart
| word | what it answers | about | drawn by | example |
|---|---|---|---|---|
| **voto** | how good was this one, now | one act, against its fascia | skyline chip (VIS-43) | a pasto 59 |
| **andamento** | where is it going | the same measure over many days | the question's instrument (§3) | peso −0,3 kg/sett. towards 72 |
| **monitoraggio** | how is the state now | a stock or a remainder that builds and drains | tank or rail (ATT-48, ATT-49) | creatina: scorte 61 %, piene in 6 giorni |

A voto judges one act; an andamento and a monitoraggio never judge the act, they say where its
measure stands in time. Both may carry a word of judgement (on pace, too fast), never a voto chip.

## 3. The questions an andamento answers (VIS-102, MOD-58), and what a smart tile says
| question | instrument (VIS-102) | the one line it must say | the reference as a channel |
|---|---|---|---|
| trend | line over the range band | «in calo da 3 settimane» | goal line, mean band |
| prediction · pace | fan | «72 kg il 20 dic · −0,3/sett.» | goal date tick |
| reach, every day | bar + cells of the days | «7 giorni su 7 sopra 2 l» | target tick |
| yes/no | cells | «presa 9 giorni su 14 · 4 di fila» | goal «n volte» |
| stock | tank | «scorte 61 % · piene in 6 giorni» | full line, fascia |
| remainder | rail (decay) | «a letto ≈ 40 mg» | bed time, 50 mg edge |
| spread · regularity | band | «±40 min · più regolare» | mean |
| against past self | ghost | «+5 kg rispetto a 4 settimane fa» | the ghost |

## 4. Every type with his data: verdict (his §254) and what it is followed by
| type | verdict | andamento / monitoraggio (main first) | data today | ORCA |
|---|---|---|---|---|
| cibo, pasto | voto | — (only «usato n volte», a count) | ✓ | ATT-05, ATT-36 |
| assunzione · creatina | andamento | **stock** (scorte, built in `core/food/creatine`), yes/no (presa) | ✓ | ATT-48, ATT-14 |
| assunzione · caffè | andamento | **remainder** (a letto), reach (oggi vs 400 mg), yes/no | ✓ | ATT-49, ATT-13 |
| acqua | andamento | **reach every day** (vs need), streak | ✓ | ATT-15 |
| passi | andamento | **reach every day** (vs target), trend of the 7-day mean | ✓ | ATT-25 |
| pesata | both | voto + **trend & pace** to the goal (fan) | ✓ | ATT-27, ATT-51, ATT-52 |
| sonno | both | voto + **regularity** (band), hours vs need | ✓ | ATT-31, ATT-32 |
| sessione | both | voto + **yes/no** of the ritmo (cells), weekly serie per muscle vs fascia | ✓ | ATT-18, ATT-46, ATT-59 |
| esercizio | both | (voto, A5) + **trend vs record** (e1RM) | ◐ | ATT-43 |
| come stai | andamento | **trend** vs his mean | ✓ (19) | ATT-34 |
| il giorno | both | voto + the period's andamenti in small (his inbox note) | ✓ | OBJ-66 |

## 5. What makes a tile «smart» — the rules proposed
1. **Inside a tile, readable alone** (VIS-111; the §255 miss): every mark sits in a kit tile with
   its number and one word; a mark that needs a legend to be read is wrong.
2. **One question per tile, its instrument** (VIS-102); the reference is a channel of it (a goal
   tick, a mean band, a ghost), never a second tile.
3. **It picks what to say** («selezione intelligente»): of its questions, the most notable now —
   a streak at its length, a pace off the goal, a stock near full or empty, a change from the
   past self; otherwise its plainest value. The choice is a rule per question, tested, never typed.
4. **It knows when it does not know** (PRD-22, PRD-23): under its minimum data (e.g. 3 weigh-ins,
   7 nights) it says «non so ancora» with what is missing, no drawing.
5. **Levels, one piece** (VIS-70): L0 a small tile (the instrument at its smallest + the line of
   §3) · L1 the tile wide, with its window chips (7 · 30 · 90 days) · L2 the full `Chart` with its
   «Perché?». A tap goes up a level; the level is remembered per piece.
6. **The same tile in every place**, only its level changes (§6): what is learnt in one place is
   learnt everywhere (PRD-03).

## 6. Where it lives, at which level
| place | what shows | level |
|---|---|---|
| a Box, shut | the voto chip, or for an andamento type nothing new — the row stays one line at 320 (F8) | — |
| a Box, open | the andamento tile beside the misure (both types: beside the criteria) | L0 → L1 |
| the day's card (Oggi) | the day's voto + the andamenti that moved today, a few, «bello da vedere» | L0, grows to L1 |
| Andamento (a period) | every andamento of an area, each at L1, the period's chips shared | L1 → L2 |
| Obiettivi | the goal's own andamento: pace and prediction (fan) | L1 |
| the object page | its andamento at L2 | L2 |

So Q-37 is answered by rule 6: the shut row keeps one spot for the voto; the andamento lives in
the open box and in the places above it.

## 7. What the code has, and the misses
- Built: `Chart` (line, points, uncertainty, goal: Peso), `DoneCells` (week, month, goal),
  `Fascia` (ranges), `creatineOn` (stores), `caffeineLeft` (remainder), Obiettivi's pace words.
- Not built: the tank, the fan outside Peso, the ghost, the band.
- Misses of 24 Nov, to undo on `q33-one-box`: the 14 cells in the shut row (outside a tile,
  unreadable alone); **ATT-65** duplicates **ATT-48** «scorte» — drop ATT-65, wire ATT-48.

## 8. Next, once he corrects this (Q-38 (a) step 2)
Three questions first, the ones with his data every day: **stock** (creatina), **reach every day**
(acqua, passi), **trend & pace** (peso). For each, three tiles in the kit gallery at L0 and L1,
photos at 320 with his data, his pick; then one rule (a VIS row) and the ORCA cells, and every
type through it.

## 9. His to settle on this page
1. §2: the three words — keep «monitoraggio» apart, or one word «andamento» for both?
2. §4: any type in the wrong row, any andamento missing.
3. §5 rule 3: what counts as notable, per question.
4. §6: the shut row without andamento (Q-37 by rule 6), or a small sign there.
