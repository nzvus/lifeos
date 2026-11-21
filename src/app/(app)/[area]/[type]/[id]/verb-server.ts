/**
 * The object verbs' server side as one object (PAT-24, PAT-101): what a page passes to the
 * features that run verbs — the object page, and each box's actions row in the Elenco.
 */
import {
  objectEdit,
  objectMerge,
  objectMergePreview,
  objectUndo,
  objectVerb,
} from "./actions";
import {
  addBrand,
  addBrandFromCode,
  addPack,
  barcodeLookup,
  estimateSet,
  setPack,
} from "./food-actions";
import { kinAddChild, kinAddParent, kinStep, pastoFood } from "./kin-actions";

export const VERB_SERVER = {
  run: objectVerb,
  revert: objectUndo,
  mergePreview: objectMergePreview,
  merge: objectMerge,
  edit: objectEdit,
  kin: { step: kinStep, addParent: kinAddParent, addChild: kinAddChild, food: pastoFood },
  brand: {
    add: addBrand,
    addPack,
    setPack,
    estimate: estimateSet,
    lookup: barcodeLookup,
    fromCode: addBrandFromCode,
  },
};
