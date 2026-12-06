CREATE TABLE "ai_quotas" (
	"store_id" uuid NOT NULL,
	"feature" text NOT NULL,
	"monthly_cap" integer NOT NULL,
	CONSTRAINT "ai_quotas_store_id_feature_pk" PRIMARY KEY("store_id","feature")
);
--> statement-breakpoint
CREATE TABLE "ai_usage" (
	"store_id" uuid NOT NULL,
	"feature" text NOT NULL,
	"period" text NOT NULL,
	"units" integer DEFAULT 0 NOT NULL,
	"input_tokens" bigint DEFAULT 0 NOT NULL,
	"output_tokens" bigint DEFAULT 0 NOT NULL,
	"cost_micros" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "ai_usage_store_id_feature_period_pk" PRIMARY KEY("store_id","feature","period")
);
--> statement-breakpoint
ALTER TABLE "ai_quotas" ADD CONSTRAINT "ai_quotas_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;