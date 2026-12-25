/**
 * core/db/schema/plans.ts — models, goals and decisions (schema.md "Plans,
 * goals, decisions", concepts §5 and §7, E3).
 *
 *   catalog_items «cycle» ─< cycle_steps   a ciclo's steps in order (MOD-36, ADR-0062;
 *                                          the same id as its old `templates` row)
 *   (templates, template_blocks, cycles_state, week_layouts: dropped by 0011, his Q-25 (a);
 *    their definitions stay in legacy-plans.ts for the repair tests only)
 *   goals         a history by since_day
 *   decisions     what the person decided; never recomputed
 *
 * A cycle's next step is not stored: E3 derives it from the steps and what
 * was done (v1 ADR-0024: derived, never stored).
 */
import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { idColumn, ownerColumn, tstz, value } from "./columns";
import { catalogItems } from "./definitions";

export const cycleSteps = pgTable(
  "cycle_steps",
  {
    id: idColumn(),
    userId: ownerColumn(),
    cycleId: uuid("cycle_id").notNull(),
    position: integer("position").notNull(),
    // its items are in cycle_step_items; none is a rest
    /** What the step is called ("Push", "Riposo"); v1's slot label. */
    label: text("label").notNull().default(""),
  },
  (t) => [
    unique("cycle_steps_id_user_uq").on(t.id, t.userId),
    // A ciclo is a catalog «cycle» (MOD-36, ADR-0062): the same id as its old template row.
    foreignKey({
      name: "cycle_steps_cycle_fk",
      columns: [t.cycleId, t.userId],
      foreignColumns: [catalogItems.id, catalogItems.userId],
    }).onDelete("cascade"),
    uniqueIndex("cycle_steps_cycle_position_uq").on(t.cycleId, t.position),
  ],
);

/** A step's items (routines, exercises, recipes): E3 `Step.keys`; an occurrence of any of them counts. */
export const cycleStepItems = pgTable(
  "cycle_step_items",
  {
    userId: ownerColumn(),
    stepId: uuid("step_id").notNull(),
    position: integer("position").notNull(),
    itemId: uuid("item_id").notNull(),
  },
  (t) => [
    primaryKey({ name: "cycle_step_items_pk", columns: [t.stepId, t.position] }),
    foreignKey({
      name: "cycle_step_items_step_fk",
      columns: [t.stepId, t.userId],
      foreignColumns: [cycleSteps.id, cycleSteps.userId],
    }).onDelete("cascade"),
    foreignKey({
      name: "cycle_step_items_item_fk",
      columns: [t.itemId, t.userId],
      foreignColumns: [catalogItems.id, catalogItems.userId],
    }).onDelete("restrict"),
  ],
);

/** A goal on a metric (E2 definition); a change starts a new row from a day, past days keep theirs. */
export const goals = pgTable(
  "goals",
  {
    id: idColumn(),
    userId: ownerColumn(),
    metric: jsonb("metric").notNull(),
    target: text("target").$type<"at_least" | "at_most" | "range" | "reach">().notNull(),
    value: value("value"),
    low: value("low"),
    high: value("high"),
    byDate: date("by_date", { mode: "string" }),
    sinceDay: date("since_day", { mode: "string" }).notNull(),
    untilDay: date("until_day", { mode: "string" }),
    createdAt: tstz("created_at").defaultNow().notNull(),
  },
  (t) => [
    check(
      "goals_target_ck",
      sql`${t.target} in ('at_least', 'at_most', 'range', 'reach')`,
    ),
    check(
      "goals_values_ck",
      sql`(${t.target} = 'range' and ${t.low} is not null and ${t.high} is not null and ${t.low} <= ${t.high}) or (${t.target} <> 'range' and ${t.value} is not null)`,
    ),
    check("goals_until_ck", sql`${t.untilDay} is null or ${t.untilDay} >= ${t.sinceDay}`),
    index("goals_user_since_idx").on(t.userId, t.sinceDay),
  ],
);

export const DECISION_KINDS = [
  "day_closed",
  "day_rough",
  "week_targets",
  "day_targets",
  "cycle_override",
  "cycle_skip",
  "habit_excused",
] as const;

export const decisions = pgTable(
  "decisions",
  {
    userId: ownerColumn(),
    kind: text("kind").$type<(typeof DECISION_KINDS)[number]>().notNull(),
    day: date("day", { mode: "string" }).notNull(),
    /** What it is about on that day (a cycle's id, a habit's id), "" when the day says it all. */
    key: text("key").notNull().default(""),
    payload: jsonb("payload").notNull().default({}),
    createdAt: tstz("created_at").defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ name: "decisions_pk", columns: [t.userId, t.kind, t.day, t.key] }),
    check(
      "decisions_kind_ck",
      sql`${t.kind} in ('day_closed', 'day_rough', 'week_targets', 'day_targets', 'cycle_override', 'cycle_skip', 'habit_excused')`,
    ),
  ],
);
