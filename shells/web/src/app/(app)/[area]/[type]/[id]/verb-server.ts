/**
 * The object verbs' server side as one object (PAT-24, PAT-101): what a page passes to the
 * features that run verbs — the object page, and each box's actions row in the Library.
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
  newFood,
  newIntake,
  newFoodFromCode,
  estimateSet,
  sourceSet,
  setPack,
  packPrice,
} from "./food-actions";
import {
  heldAdd,
  heldSet,
  heldSwap,
  newMeal,
  mealFood,
  mealFoodBrand,
  mealFoodPreps,
  mealJoin,
  mealTurn,
  wayAdd,
} from "./kin-actions";
import { dishCook, dishPot, dishWeigh } from "./cook-actions";
import { mealPreps } from "./meal-preps";
import { logNow, revertChange } from "@/app/(app)/oggi/[[...day]]/actions";
import { newExercise } from "./exercise-actions";
import { newRoute } from "./route-actions";
import { exerciseView } from "./exercise-view";
import { foodView } from "./food-view";
import { newRoutine, routineExercise } from "./routine-actions";
import { routineOffers, routineView } from "./routine-view";
import { lineFoods } from "./line-foods";
import { thingDayAct, thingDays } from "./thing-days";

export const VERB_SERVER = {
  run: objectVerb,
  revert: objectUndo,
  mergePreview: objectMergePreview,
  merge: objectMerge,
  edit: objectEdit,
  rename: objectRename,
  exercise: { view: exerciseView },
  routine: { view: routineView, offers: routineOffers, exercise: routineExercise },
  days: { read: thingDays, act: thingDayAct },
  food: { view: foodView, lines: lineFoods },
  meal: {
    hold: heldAdd,
    held: heldSet,
    swap: heldSwap,
    food: mealFood,
    brand: mealFoodBrand,
    stati: mealFoodPreps,
    prepsOf: mealPreps,
    way: wayAdd,
    join: mealJoin,
    turn: mealTurn,
    cook: { pot: dishPot, make: dishCook, weigh: dishWeigh },
  },
  log: { now: logNow, revert: revertChange },
  make: {
    cibo: newFood,
    foodFromCode: newFoodFromCode,
    pasto: newMeal,
    exercise: newExercise,
    intake: newIntake,
    route: newRoute,
    routine: newRoutine,
  },
  brand: {
    add: addBrand,
    addPack,
    setPack,
    packPrice,
    estimate: estimateSet,
    source: sourceSet,
    lookup: barcodeLookup,
    fromCode: addBrandFromCode,
    offer: offerFromCode,
    bin: { brand: binBrand, pack: binPack, back: binBack },
  },
};
