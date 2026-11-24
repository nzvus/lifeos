-- His «yc» on Q-25 (a), 24 Nov: the old Piano tables go (nothing in the app reads them since 12 Nov).
-- The step's model column first: dropping «templates» with CASCADE would take its key away.
ALTER TABLE "cycle_steps" DROP CONSTRAINT "cycle_steps_step_fk";--> statement-breakpoint
ALTER TABLE "cycle_steps" DROP COLUMN "step_template_id";--> statement-breakpoint
DROP TABLE "week_layouts";--> statement-breakpoint
DROP TABLE "cycles_state";--> statement-breakpoint
DROP TABLE "template_blocks";--> statement-breakpoint
DROP TABLE "templates";
