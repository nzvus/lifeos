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
2. [ ] The look, shown first: the ricette in the marche's own row (`VariantRow`, W-159), never as a list down
   (refused 22 Dec), and Q-568 (a)'s two tiles. **Stop B: his word on the round.**
3. [x] (22 Dec, branch `b2-ricette`; the spec's text of MOD-21 is left) Core: the type `ricetta` (levels, parent `recipe`), MOD-21; readers list the ways under the dish; a
   voce's `item_id` names its way. Its own catalog key, or `family.ts` `variantsToKin` (the export's loader)
   turns it into a child. Proof: the replay sample equal.
4. [ ] Verbs, through the door (PAT-24): a new ricetta (from a voce by `toLibrary`, from the box); «È una
   ricetta di…», one undo. The `kin` refusal goes for «a new ricetta».
5. [x] (22 Dec, branch `b2-ricette`; FD-02's text is left) The dish's voto = the mean of its ways by use (Q-567 (a)); the Elenco lists dishes.
6. [ ] Out: `kinAddChild`, `kinLinkNear`, `linkNear`, `nearKin`; MOD-01's `variants` slot
   (`kinds/catalog-type.ts:71`); a meal goes inside from the lines' search.
