CREATE TABLE "volume" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "volume_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"status" varchar(20) DEFAULT 'planned' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "volume_title_not_blank" CHECK (btrim("volume"."title") <> ''),
	CONSTRAINT "volume_status_valid" CHECK ("volume"."status" in ('planned', 'writing', 'completed'))
);
--> statement-breakpoint
ALTER TABLE "volume" ADD CONSTRAINT "volume_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "volume_novel_id_title_unique" ON "volume" USING btree ("novel_id","title");--> statement-breakpoint
CREATE INDEX "volume_novel_id_sort_order_idx" ON "volume" USING btree ("novel_id","sort_order");