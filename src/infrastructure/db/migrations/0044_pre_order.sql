ALTER TABLE "orders" ADD COLUMN "pre_order" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "pre_order" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "pre_order_note" text DEFAULT '' NOT NULL;