// Every item of the ledger this script measures, by family (one setup each).
import day from "./items-day.mjs";
import gym from "./items-gym.mjs";
import objects from "./items-objects.mjs";
import pages from "./items-pages.mjs";

export const FAMILIES = { ...pages, ...objects, ...day, ...gym };
