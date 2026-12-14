/**
 * core/db/schema/legacy-plans.ts — the old Piano tables, dropped by migration 0011 (his «yc» on
 * Q-25 (a), 24 Nov). Not exported by schema/index.ts, so drizzle-kit and the app never see them:
 * only the data-repair tests use them, on a database migrated up to 0010
 * (`createTestDb({ before: "0011" })`), to keep proving the repairs that ran on them.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { idColumn, ownerColumn, timestamps, tstz } from "./columns";
import { catalogItems } from "./definitions";

export const templates = pgTable(
  "templates",
  {
    id: idColumn(),
    userId: ownerColumn(),
    scope: text("scope").$type<"block" | "day" | "week" | "cycle">().notNull(),
    name: text("name").notNull(),
    extendsId: uuid("extends_id"),
    /** A habit: block + recurrence (E1 `Recurrence`). */
    recurrence: jsonb("recurrence"),
    /** A day model's targets: fixed numbers, or follow the goal (E5's parameters). */
    targets: jsonb("targets"),
    startDay: date("start_day", { mode: "string" }),
    active: boolean("active").notNull().default(true),
    ...timestamps(),
    deletedAt: tstz("deleted_at"),
  },
  (t) => [
    unique("templates_id_user_uq").on(t.id, t.userId),
    foreignKey({
      name: "templates_extends_fk",
      columns: [t.extendsId, t.userId],
      foreignColumns: [t.id, t.userId],
    }).onDelete("restrict"),
    check("templates_scope_ck", sql`${t.scope} in ('block', 'day', 'week', 'cycle')`),
    check(
      "templates_not_self_ck",
      sql`${t.extendsId} is null or ${t.extendsId} <> ${t.id}`,
    ),
  ],
);

export const templateBlocks = pgTable(
  "template_blocks",
  {
    id: idColumn(),
    userId: ownerColumn(),
    templateId: uuid("template_id").notNull(),
    position: integer("position").notNull(),
    kind: text("kind"),
    itemId: uuid("item_id"),
    /** E3 `When`; null on a changed inherited block that keeps the base's. */
    when: text("when").$type<
      "absolute" | "after_block" | "after_wake" | "before_bed" | "unset"
    >(),
    atMin: integer("at_min"),
    anchorBlockId: uuid("anchor_block_id"),
    offsetMin: integer("offset_min"),
    durationMin: integer("duration_min"),
    /** Bound to a cycle: the block takes the step due (E3). */
    cycleId: uuid("cycle_id"),
    kcalShare: numeric("kcal_share", { precision: 4, scale: 3, mode: "string" }),
    proteinShare: numeric("protein_share", { precision: 4, scale: 3, mode: "string" }),
    defaults: jsonb("defaults").$type<Record<string, unknown>>(),
    /** This row changes that inherited block (its non-null fields win), or hides it with `removed`. */
    baseBlockId: uuid("base_block_id"),
    removed: boolean("removed").notNull().default(false),
  },
  (t) => [
    unique("template_blocks_id_user_uq").on(t.id, t.userId),
    foreignKey({
      name: "template_blocks_template_fk",
      columns: [t.templateId, t.userId],
      foreignColumns: [templates.id, templates.userId],
    }).onDelete("cascade"),
    foreignKey({
      name: "template_blocks_item_fk",
      columns: [t.itemId, t.userId],
      foreignColumns: [catalogItems.id, catalogItems.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "template_blocks_cycle_fk",
      columns: [t.cycleId, t.userId],
      foreignColumns: [templates.id, templates.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "template_blocks_anchor_fk",
      columns: [t.anchorBlockId, t.userId],
      foreignColumns: [t.id, t.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "template_blocks_base_fk",
      columns: [t.baseBlockId, t.userId],
      foreignColumns: [t.id, t.userId],
    }).onDelete("cascade"),
    check(
      "template_blocks_when_ck",
      sql`${t.when} is null or ${t.when} in ('absolute', 'after_block', 'after_wake', 'before_bed', 'unset')`,
    ),
    // A block of its own needs a kind and a when; a difference on a base block may leave them to the base.
    check(
      "template_blocks_own_ck",
      sql`${t.baseBlockId} is not null or (${t.kind} is not null and ${t.when} is not null)`,
    ),
    check(
      "template_blocks_removed_ck",
      sql`not ${t.removed} or ${t.baseBlockId} is not null`,
    ),
    check(
      "template_blocks_shares_ck",
      sql`(${t.kcalShare} is null or (${t.kcalShare} >= 0 and ${t.kcalShare} <= 1)) and (${t.proteinShare} is null or (${t.proteinShare} >= 0 and ${t.proteinShare} <= 1))`,
    ),
    index("template_blocks_template_idx").on(t.templateId),
  ],
);

export const cyclesState = pgTable(
  "cycles_state",
  {
    cycleId: uuid("cycle_id").primaryKey(),
    userId: ownerColumn(),
    advance: text("advance")
      .$type<"occurrence" | "date">()
      .notNull()
      .default("occurrence"),
    onSkip: text("on_skip").$type<"shift" | "lose">().notNull().default("lose"),
  },
  (t) => [
    foreignKey({
      name: "cycles_state_cycle_fk",
      columns: [t.cycleId, t.userId],
      foreignColumns: [templates.id, templates.userId],
    }).onDelete("cascade"),
    check("cycles_state_advance_ck", sql`${t.advance} in ('occurrence', 'date')`),
    check("cycles_state_on_skip_ck", sql`${t.onSkip} in ('shift', 'lose')`),
  ],
);

export const weekLayouts = pgTable(
  "week_layouts",
  {
    userId: ownerColumn(),
    /** ISO weekday, Monday 1 … Sunday 7. */
    weekday: smallint("weekday").notNull(),
    templateId: uuid("template_id").notNull(),
  },
  (t) => [
    primaryKey({ name: "week_layouts_pk", columns: [t.userId, t.weekday] }),
    foreignKey({
      name: "week_layouts_template_fk",
      columns: [t.templateId, t.userId],
      foreignColumns: [templates.id, templates.userId],
    }).onDelete("cascade"),
    check("week_layouts_weekday_ck", sql`${t.weekday} between 1 and 7`),
  ],
);
