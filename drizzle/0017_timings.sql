CREATE TABLE "timings" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"kind" text NOT NULL,
	"path" text NOT NULL,
	"ms" integer NOT NULL,
	"bytes" integer,
	"device" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "timings_kind_ck" CHECK ("timings"."kind" in ('load', 'move', 'tap')),
	CONSTRAINT "timings_device_ck" CHECK ("timings"."device" in ('phone', 'computer')),
	CONSTRAINT "timings_ms_ck" CHECK ("timings"."ms" >= 0 and "timings"."ms" < 600000),
	CONSTRAINT "timings_bytes_ck" CHECK ("timings"."bytes" is null or "timings"."bytes" >= 0)
);
--> statement-breakpoint
ALTER TABLE "timings" ADD CONSTRAINT "timings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "timings_user_at_ix" ON "timings" USING btree ("user_id","at");