# Tasks — 2026-12-17-recipes (W-208)

Stop A passed: Q-565 (b), 18 Dec. No slice needs a migration (`archive/2026-12-22-studies/variants.md`).

0. [x] The study (17 Dec, ap): reading list, the counts on his 16 Dec export, three options drawn
   on his porridge and gelato, Q-565…Q-569 drafted (`proposal.md`). Places: (a) none on screen; (b)
   his answers on kin (Q-117 (a), Q-193 (a), Q-447 (a)) quoted, none changed; (c) nothing leaves
   his screen; (d) no page or action added (no floor row). Tests citing IDs: none (no code). Docs
   touched: this folder.
1. [x] The papers (22 Dec, W-159 slice 0): the delta final for (b), its ORCA rows (OBJ-88, ATT-169), the
   stale lines of W-159 and W-208; ATT-161 and ATT-162 were each used for two things: «presa a dosi» is
   ATT-167 and «preferito» ATT-168 in `2026-11-29-add`. Tests: none (no code).
2. [x] The look: the ricette in the marche's own row (`VariantRow`, W-159; the chip Q-646 (a)), never as a
   list down (refused 22 Dec). **Stop B passed 22 Dec:** touched by the user, «Mi piace» (W-251; what is to
   adjust there, editing and opening, is that item's).
   2b. [ ] Q-568 (a)'s two tiles and «È una ricetta di…»: built on branch `data-w159` (24 Dec), its photos
   wait for the user's eyes; not merged before.
3. [x] (22 Dec, branch `b2-ricette`; spec 23 Dec: MOD-21, MOD-01, OBJ-88) Core: the type `ricetta` (levels, parent `recipe`), MOD-21; readers list the ways under the dish; a
   voce's `item_id` names its way. Its own catalog key, or `family.ts` `variantsToKin` (the export's loader)
   turns it into a child. Proof: the replay sample equal.
4. [x] (22 Dec, branch `b2-ricette`) Verbs, through the door (PAT-24): a new ricetta from the box
   (`way-verbs.ts` `createWay`, the action `wayAdd`), renamed and binned from its chip held; one undo each.
   4b. [x] (24 Dec, branch `data-w159`; spec: MOD-21, PAT-103) A new ricetta from a voce (`toLibrary`,
   Q-568 (a)), the `kin` refusal gone; «È una ricetta di…» (`makeWayOf`, Q-569 (a)), one undo each.
5. [x] (22 Dec, branch `b2-ricette`; spec 23 Dec: FD-02, ATT-169) The dish's voto = the mean of its ways by use (Q-567 (a)); the Elenco lists dishes.
6. [x] (22 Dec, B1 and `b2-ricette`; spec: MOD-23, PAT-103) Out: `kinAddChild`, `kinLinkNear`, `linkNear`,
   `nearKin`; a meal goes inside from the lines' search.
   6b. [x] (24 Dec, branch `data-w159`) MOD-01's `variants` slot out (`kinds/catalog-type.ts:71`), with its half of the test in
   `types.test.ts`.
