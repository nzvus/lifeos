CREATE TABLE "changes" (
	"user_id" uuid NOT NULL,
	"device" text NOT NULL,
	"change_id" uuid NOT NULL,
	"seq" bigint GENERATED ALWAYS AS IDENTITY (sequence name "changes_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"rows" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "changes_user_id_device_change_id_pk" PRIMARY KEY("user_id","device","change_id"),
	CONSTRAINT "changes_device_ck" CHECK (length("changes"."device") between 1 and 64),
	CONSTRAINT "changes_rows_ck" CHECK (case when jsonb_typeof("changes"."rows") = 'array' then jsonb_array_length("changes"."rows") > 0 else false end)
);
--> statement-breakpoint
ALTER TABLE "changes" ADD CONSTRAINT "changes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "changes_user_seq_ix" ON "changes" USING btree ("user_id","seq");