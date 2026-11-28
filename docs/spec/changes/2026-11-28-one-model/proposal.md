# One model — proposal

**Zoom:** Z2 → Z4 → Z5 and back (the measures layer of `model.md`, the ORCA tables, the rules
of `domains/`). No Z3: nothing is drawn in this change.
**ORCA cells:** `orca/attributes` — the References of every measured row (ranges for every
object, as the day's); `orca/relationships` — «derived from» between voci (a sessione ↔ a
pasto ↔ the day); the context rows (OBJ-79's contesto, MOD-63's signals). The exact rows are
named at stop A.

## Why (the user's words)
- **27 Nov (five-places §369):** «perché non mettere anche una barra per le calorie con i
  consumi e anche gli stessi range per il pasto? Sarebbe utile fare la stessa cosa anche per la
  giornata… Anche per i pasti puoi mettere i range che poi determinano i voti, mettendo range
  decenti per quella porzione».
- **27 Nov, on Q-67 (§371):** «un misto tra uno e due. Dipende anche molto dal tipo di
  contesto… I range devono essere un riflesso per i pasti dei loro voti. I voti devono contare
  molto del contesto: di quello che hai assunto, di quello che hai consumato nella giornata, di
  quello che hai fatto prima, se hai fatto palestra, se hai fatto altre attività, se hai
  mangiato prima qualcos'altro… se hai sbagliato con un pasto prima, il pasto dopo che aggiusta
  le macro non deve essere valutato di nuovo male… andrebbe applicato a molte più altre cose».
- **27 Nov (§372):** «stai di nuovo… andando nello specifico… Io ti ho detto questa cosa come
  contesto per riformalizzare meglio tutto e non andare a caso… anche i macros dovrebbero avere
  il loro range anche per i pasti… così… possiamo fare identica la scheda del giorno addensando
  e sovrapponendo anche più dati di consumo… Certe informazioni devono essere separate. Una
  tile nella timeline della palestra e una del pasto devono mostrare cose diverse, però molto
  correlate e dipendenti, che si influenzano a vicenda, indipendentemente dalla temporalità. La
  giornata deve riflettere tutto questo e anche di più. Ovviamente vale anche questo per i
  micronutrienti. È fondamentale guardare più a fondo le tabelle che ti ho già confermato e
  iniziare da quelle.»
- **28 Nov:** «i want you to guide me… try to understand what it would really mean for the big
  picture». The whole of what came before: `archive/2026-11-14-five-places/distill.md`
  («What stands»: his twelve rules, the approved pieces, the open work); his exact words at
  the § it cites in that folder's `proposal.md`.

## What
- One tables round (ADR-0064), from the ORCA rows he confirmed: for every measured thing —
  what it is judged against at each frame (own · day · session · period), so a pasto, a
  sessione and the day carry ranges for kcal, macros and micros the same way; which voci move
  each other's ranges and voti, whatever their order in time; what the context adds; what is
  shared by every object and what stays its own.
- Claude's proposal «judge the move, not the plate» (five-places §371) is one input, not
  decided: it is weighed against the tables.
- Each claim counted on his export.

## Not in this change
- Any tile, box or page (the kit shell and the types are the backlog's groups 2–5).
- Deleting the obsolete pages (Q-59).

## Stop
- **Stop A:** the tables and their conflicts, his word, before any rule is written in the delta.
- No stop B: nothing is drawn here.
