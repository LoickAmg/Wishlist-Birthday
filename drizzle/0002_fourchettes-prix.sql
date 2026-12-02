ALTER TABLE "item_sources" ADD COLUMN "price_max_cents" integer;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "price_max_cents" integer;