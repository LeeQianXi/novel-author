CREATE TABLE "level" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "level_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"level" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "level_name_not_blank" CHECK (btrim("level"."name") <> '')
);
--> statement-breakpoint
CREATE TABLE "node" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "node_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"node_type_id" integer NOT NULL,
	"level_id" integer NOT NULL,
	"name" varchar(200) NOT NULL,
	"description" text,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "node_name_not_blank" CHECK (btrim("node"."name") <> '')
);
--> statement-breakpoint
CREATE TABLE "node_type" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "node_type_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"type" varchar NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"icon" varchar(100),
	"color" varchar(20),
	"fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "node_type_type_format" CHECK ("node_type"."type" ~ '^[a-z0-9]+$'),
	CONSTRAINT "node_type_name_not_blank" CHECK (btrim("node_type"."name") <> '')
);
--> statement-breakpoint
ALTER TABLE "level" ADD CONSTRAINT "level_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node" ADD CONSTRAINT "node_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node" ADD CONSTRAINT "node_node_type_id_node_type_id_fk" FOREIGN KEY ("node_type_id") REFERENCES "public"."node_type"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node" ADD CONSTRAINT "node_level_id_level_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."level"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node_type" ADD CONSTRAINT "node_type_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "level_novel_id_level_unique" ON "level" USING btree ("novel_id","level");--> statement-breakpoint
CREATE INDEX "node_novel_id_idx" ON "node" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "node_node_type_id_idx" ON "node" USING btree ("node_type_id");--> statement-breakpoint
CREATE INDEX "node_level_id_idx" ON "node" USING btree ("level_id");--> statement-breakpoint
CREATE UNIQUE INDEX "node_type_novel_id_type_unique" ON "node_type" USING btree ("novel_id","type");