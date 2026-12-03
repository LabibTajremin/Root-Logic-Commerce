CREATE TABLE "auto_calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"phone" text NOT NULL,
	"token" text NOT NULL,
	"status" text DEFAULT 'calling' NOT NULL,
	"digit" text,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auto_calls_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "auto_calls" ADD CONSTRAINT "auto_calls_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auto_calls" ADD CONSTRAINT "auto_calls_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auto_calls_store_idx" ON "auto_calls" USING btree ("store_id","created_at");