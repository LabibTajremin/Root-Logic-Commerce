CREATE TABLE "attendance" (
	"store_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"in_at" timestamp with time zone NOT NULL,
	"out_at" timestamp with time zone,
	"break_minutes" integer DEFAULT 0 NOT NULL,
	"break_from" timestamp with time zone,
	CONSTRAINT "attendance_store_id_user_id_day_pk" PRIMARY KEY("store_id","user_id","day")
);
--> statement-breakpoint
CREATE TABLE "hr_profiles" (
	"store_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"salary" integer NOT NULL,
	"shift_start" text NOT NULL,
	"shift_end" text NOT NULL,
	"grace_minutes" integer NOT NULL,
	"break_minutes" integer NOT NULL,
	"daily_target" integer NOT NULL,
	CONSTRAINT "hr_profiles_store_id_user_id_pk" PRIMARY KEY("store_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "hr_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"from_day" date NOT NULL,
	"to_day" date NOT NULL,
	"amount" integer DEFAULT 0 NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_reports" (
	"store_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_reports_store_id_user_id_day_pk" PRIMARY KEY("store_id","user_id","day")
);
--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hr_profiles" ADD CONSTRAINT "hr_profiles_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hr_requests" ADD CONSTRAINT "hr_requests_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_reports" ADD CONSTRAINT "work_reports_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hr_requests_store_idx" ON "hr_requests" USING btree ("store_id","status");