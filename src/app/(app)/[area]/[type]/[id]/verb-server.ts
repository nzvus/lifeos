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
  addPack,
  barcodeLookup,
  newCibo,
  newCiboFromCode,
  estimateSet,
  setPack,
  packPrice,
} from "./food-actions";
import {
  kinAddChild,
  kinAddParent,
  kinStep,
  newPasto,
  pastoFood,
  pastoFoodBrand,
} from "./kin-actions";

export const VERB_SERVER = {
  run: objectVerb,
  revert: objectUndo,
  mergePreview: objectMergePreview,
  merge: objectMerge,
  edit: objectEdit,
  rename: objectRename,
  kin: {
    step: kinStep,
    addParent: kinAddParent,
    addChild: kinAddChild,
    food: pastoFood,
    brand: pastoFoodBrand,
  },
  make: { cibo: newCibo, ciboFromCode: newCiboFromCode, pasto: newPasto },
  brand: {
    add: addBrand,
    addPack,
    setPack,
    packPrice,
    estimate: estimateSet,
    lookup: barcodeLookup,
    fromCode: addBrandFromCode,
  },
};
