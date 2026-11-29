CREATE TABLE "assignments" (
	"store_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"ref" text NOT NULL,
	"phone" text NOT NULL,
	"user_id" text NOT NULL,
	"day" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assignments_store_id_kind_ref_pk" PRIMARY KEY("store_id","kind","ref")
);
--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assignments_store_day_idx" ON "assignments" USING btree ("store_id","day");--> statement-breakpoint
CREATE INDEX "assignments_store_phone_idx" ON "assignments" USING btree ("store_id","phone");