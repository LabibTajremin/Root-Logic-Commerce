CREATE TABLE "ai_visitor_tries" (
	"store_id" uuid NOT NULL,
	"visitor" text NOT NULL,
	"day" text NOT NULL,
	"tries" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ai_visitor_tries_store_id_visitor_day_pk" PRIMARY KEY("store_id","visitor","day")
);
--> statement-breakpoint
ALTER TABLE "ai_visitor_tries" ADD CONSTRAINT "ai_visitor_tries_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;