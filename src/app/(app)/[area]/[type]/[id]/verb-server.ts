/**
 * The object verbs' server side as one object (PAT-24, PAT-101): what a page passes to the
 * features that run verbs — the object page, and each box's actions row in the Elenco.
 */
import {
  objectEdit,
  objectMerge,
  objectMergePreview,
  objectRename,
  objectUndo,
  objectVerb,
} from "./actions";
import {
  addBrand,
  addBrandFromCode,
  offerFromCode,
  addPack,
  barcodeLookup,
  binBack,
  binBrand,
  binPack,
  newCibo,
  newCiboFromCode,
  estimateSet,
  setPack,
  packPrice,
} from "./food-actions";
import {
  kinAddChild,
  kinAddParent,
  kinDetach,
  kinLinkNear,
  kinStep,
  newPasto,
  pastoFood,
  pastoFoodBrand,
  pastoFoodStati,
} from "./kin-actions";
import { pastoStati } from "./pasto-stati";
import { logNow, removeEntry } from "@/app/(app)/oggi/[[...day]]/actions";
import { exerciseView } from "./exercise-view";
import { foodView } from "./food-view";
import { routineView } from "./routine-view";
import { lineCibi } from "./line-cibi";

export const VERB_SERVER = {
  run: objectVerb,
  revert: objectUndo,
  mergePreview: objectMergePreview,
  merge: objectMerge,
  edit: objectEdit,
  rename: objectRename,
  exercise: { view: exerciseView },
  routine: { view: routineView },
  food: { view: foodView, lines: lineCibi },
  kin: {
    step: kinStep,
    addParent: kinAddParent,
    addChild: kinAddChild,
    detach: kinDetach,
    linkNear: kinLinkNear,
    food: pastoFood,
    brand: pastoFoodBrand,
    stati: pastoFoodStati,
    statiOf: pastoStati,
  },
  log: { now: logNow, remove: removeEntry },
  make: { cibo: newCibo, ciboFromCode: newCiboFromCode, pasto: newPasto },
  brand: {
    add: addBrand,
    addPack,
    setPack,
    packPrice,
    estimate: estimateSet,
    lookup: barcodeLookup,
    fromCode: addBrandFromCode,
    offer: offerFromCode,
    bin: { brand: binBrand, pack: binPack, back: binBack },
  },
};
