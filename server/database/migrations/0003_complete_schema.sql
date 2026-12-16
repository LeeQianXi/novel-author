CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE "chapter" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "chapter_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"title" varchar(200) NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"word_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_title_not_blank" CHECK (btrim("chapter"."title") <> ''),
	CONSTRAINT "chapter_status_valid" CHECK ("chapter"."status" in ('canon', 'draft', 'review', 'planned')),
	CONSTRAINT "chapter_word_count_nonnegative" CHECK ("chapter"."word_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "chapter_embedding" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "chapter_embedding_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"chapter_id" integer NOT NULL,
	"chunk_index" integer NOT NULL,
	"title" varchar(200) DEFAULT '' NOT NULL,
	"chunk_text" text NOT NULL,
	"chunk_hash" varchar(64) NOT NULL,
	"source_hash" varchar(64) NOT NULL,
	"provider_id" varchar(64) NOT NULL,
	"model_id" varchar(200) NOT NULL,
	"embedding" vector(1024) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_embedding_chunk_index_nonnegative" CHECK ("chapter_embedding"."chunk_index" >= 0)
);
--> statement-breakpoint
CREATE TABLE "chapter_node_relation" (
	"novel_id" integer NOT NULL,
	"chapter_id" integer NOT NULL,
	"node_id" integer NOT NULL,
	"relation" varchar(100) DEFAULT '关联' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_node_relation_chapter_id_node_id_pk" PRIMARY KEY("chapter_id","node_id")
);
--> statement-breakpoint
CREATE TABLE "chapter_previous" (
	"novel_id" integer NOT NULL,
	"chapter_id" integer NOT NULL,
	"previous_chapter_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_previous_chapter_id_previous_chapter_id_pk" PRIMARY KEY("chapter_id","previous_chapter_id"),
	CONSTRAINT "chapter_previous_not_self" CHECK ("chapter_previous"."chapter_id" <> "chapter_previous"."previous_chapter_id")
);
--> statement-breakpoint
CREATE TABLE "chapter_rule_relation" (
	"novel_id" integer NOT NULL,
	"chapter_id" integer NOT NULL,
	"rule_id" integer NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_rule_relation_chapter_id_rule_id_pk" PRIMARY KEY("chapter_id","rule_id")
);
--> statement-breakpoint
CREATE TABLE "chapter_volume" (
	"novel_id" integer NOT NULL,
	"chapter_id" integer NOT NULL,
	"volume_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chapter_volume_chapter_id_volume_id_pk" PRIMARY KEY("chapter_id","volume_id"),
	CONSTRAINT "chapter_volume_sort_order_nonnegative" CHECK ("chapter_volume"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "node_embedding" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "node_embedding_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"node_id" integer NOT NULL,
	"chunk_index" integer NOT NULL,
	"title" varchar(200) DEFAULT '' NOT NULL,
	"chunk_text" text NOT NULL,
	"chunk_hash" varchar(64) NOT NULL,
	"source_hash" varchar(64) NOT NULL,
	"provider_id" varchar(64) NOT NULL,
	"model_id" varchar(200) NOT NULL,
	"embedding" vector(1024) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "node_embedding_chunk_index_nonnegative" CHECK ("node_embedding"."chunk_index" >= 0)
);
--> statement-breakpoint
CREATE TABLE "provider" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"name" varchar(200) NOT NULL,
	"protocol" varchar(30) NOT NULL,
	"base_url" text NOT NULL,
	"status" varchar(20) DEFAULT 'unconfigured' NOT NULL,
	"key_hint" varchar(80) DEFAULT '—' NOT NULL,
	"last_synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_name_not_blank" CHECK (btrim("provider"."name") <> ''),
	CONSTRAINT "provider_base_url_not_blank" CHECK (btrim("provider"."base_url") <> ''),
	CONSTRAINT "provider_protocol_valid" CHECK ("provider"."protocol" in ('openai', 'anthropic', 'ollama', 'openrouter')),
	CONSTRAINT "provider_status_valid" CHECK ("provider"."status" in ('connected', 'configured', 'unconfigured'))
);
--> statement-breakpoint
CREATE TABLE "provider_credential" (
	"provider_id" varchar(64) PRIMARY KEY NOT NULL,
	"api_key_ciphertext" text NOT NULL,
	"api_key_iv" varchar(64) NOT NULL,
	"api_key_auth_tag" varchar(64) NOT NULL,
	"key_version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_credential_key_version_positive" CHECK ("provider_credential"."key_version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "provider_model" (
	"provider_id" varchar(64) NOT NULL,
	"model_id" varchar(200) NOT NULL,
	"name" varchar(200) NOT NULL,
	"context_window" varchar(24) DEFAULT '—' NOT NULL,
	"max_output" varchar(24) DEFAULT '—' NOT NULL,
	"caps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"price" varchar(200) DEFAULT '—' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_model_provider_id_model_id_pk" PRIMARY KEY("provider_id","model_id"),
	CONSTRAINT "provider_model_name_not_blank" CHECK (btrim("provider_model"."name") <> '')
);
--> statement-breakpoint
CREATE TABLE "validation_rule" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "validation_rule_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"name" varchar(200) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"instruction" text NOT NULL,
	"severity" varchar(20) DEFAULT 'warning' NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "validation_rule_name_not_blank" CHECK (btrim("validation_rule"."name") <> ''),
	CONSTRAINT "validation_rule_instruction_not_blank" CHECK (btrim("validation_rule"."instruction") <> ''),
	CONSTRAINT "validation_rule_severity_valid" CHECK ("validation_rule"."severity" in ('blocker', 'warning', 'suggestion'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "chapter_novel_id_id_unique" ON "chapter" USING btree ("novel_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "node_novel_id_id_unique" ON "node" USING btree ("novel_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "node_type_novel_id_id_unique" ON "node_type" USING btree ("novel_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "level_novel_id_id_unique" ON "level" USING btree ("novel_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "volume_novel_id_id_unique" ON "volume" USING btree ("novel_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "validation_rule_novel_id_id_unique" ON "validation_rule" USING btree ("novel_id","id");--> statement-breakpoint
ALTER TABLE "node" DROP CONSTRAINT "node_node_type_id_node_type_id_fk";
--> statement-breakpoint
ALTER TABLE "node" DROP CONSTRAINT "node_level_id_level_id_fk";
--> statement-breakpoint
DROP INDEX "volume_novel_id_sort_order_idx";--> statement-breakpoint
ALTER TABLE "chapter" ADD CONSTRAINT "chapter_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_embedding" ADD CONSTRAINT "chapter_embedding_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_embedding" ADD CONSTRAINT "chapter_embedding_novel_chapter_fk" FOREIGN KEY ("novel_id","chapter_id") REFERENCES "public"."chapter"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_embedding" ADD CONSTRAINT "chapter_embedding_provider_model_fk" FOREIGN KEY ("provider_id","model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_node_relation" ADD CONSTRAINT "chapter_node_relation_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_node_relation" ADD CONSTRAINT "chapter_node_relation_novel_chapter_fk" FOREIGN KEY ("novel_id","chapter_id") REFERENCES "public"."chapter"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_node_relation" ADD CONSTRAINT "chapter_node_relation_novel_node_fk" FOREIGN KEY ("novel_id","node_id") REFERENCES "public"."node"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_previous" ADD CONSTRAINT "chapter_previous_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_previous" ADD CONSTRAINT "chapter_previous_novel_chapter_fk" FOREIGN KEY ("novel_id","chapter_id") REFERENCES "public"."chapter"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_previous" ADD CONSTRAINT "chapter_previous_novel_previous_chapter_fk" FOREIGN KEY ("novel_id","previous_chapter_id") REFERENCES "public"."chapter"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_rule_relation" ADD CONSTRAINT "chapter_rule_relation_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_rule_relation" ADD CONSTRAINT "chapter_rule_relation_novel_chapter_fk" FOREIGN KEY ("novel_id","chapter_id") REFERENCES "public"."chapter"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_rule_relation" ADD CONSTRAINT "chapter_rule_relation_novel_rule_fk" FOREIGN KEY ("novel_id","rule_id") REFERENCES "public"."validation_rule"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_volume" ADD CONSTRAINT "chapter_volume_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_volume" ADD CONSTRAINT "chapter_volume_novel_chapter_fk" FOREIGN KEY ("novel_id","chapter_id") REFERENCES "public"."chapter"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chapter_volume" ADD CONSTRAINT "chapter_volume_novel_volume_fk" FOREIGN KEY ("novel_id","volume_id") REFERENCES "public"."volume"("novel_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node_embedding" ADD CONSTRAINT "node_embedding_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node_embedding" ADD CONSTRAINT "node_embedding_novel_node_fk" FOREIGN KEY ("novel_id","node_id") REFERENCES "public"."node"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node_embedding" ADD CONSTRAINT "node_embedding_provider_model_fk" FOREIGN KEY ("provider_id","model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_credential" ADD CONSTRAINT "provider_credential_provider_id_provider_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."provider"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_model" ADD CONSTRAINT "provider_model_provider_id_provider_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."provider"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validation_rule" ADD CONSTRAINT "validation_rule_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chapter_novel_id_idx" ON "chapter" USING btree ("novel_id");--> statement-breakpoint
CREATE UNIQUE INDEX "chapter_embedding_chunk_unique" ON "chapter_embedding" USING btree ("chapter_id","chunk_index","provider_id","model_id");--> statement-breakpoint
CREATE INDEX "chapter_embedding_novel_id_idx" ON "chapter_embedding" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "chapter_embedding_provider_model_idx" ON "chapter_embedding" USING btree ("provider_id","model_id");--> statement-breakpoint
CREATE INDEX "chapter_embedding_vector_hnsw_idx" ON "chapter_embedding" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "chapter_node_relation_node_id_idx" ON "chapter_node_relation" USING btree ("node_id");--> statement-breakpoint
CREATE INDEX "chapter_previous_previous_chapter_id_idx" ON "chapter_previous" USING btree ("previous_chapter_id");--> statement-breakpoint
CREATE INDEX "chapter_rule_relation_rule_id_idx" ON "chapter_rule_relation" USING btree ("rule_id");--> statement-breakpoint
CREATE UNIQUE INDEX "chapter_volume_chapter_id_unique" ON "chapter_volume" USING btree ("chapter_id");--> statement-breakpoint
CREATE UNIQUE INDEX "chapter_volume_volume_id_sort_order_unique" ON "chapter_volume" USING btree ("volume_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "node_embedding_chunk_unique" ON "node_embedding" USING btree ("node_id","chunk_index","provider_id","model_id");--> statement-breakpoint
CREATE INDEX "node_embedding_novel_id_idx" ON "node_embedding" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "node_embedding_provider_model_idx" ON "node_embedding" USING btree ("provider_id","model_id");--> statement-breakpoint
CREATE INDEX "node_embedding_vector_hnsw_idx" ON "node_embedding" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "provider_model_provider_id_idx" ON "provider_model" USING btree ("provider_id");--> statement-breakpoint
CREATE INDEX "validation_rule_novel_id_idx" ON "validation_rule" USING btree ("novel_id");--> statement-breakpoint
ALTER TABLE "node" ADD CONSTRAINT "node_novel_node_type_fk" FOREIGN KEY ("novel_id","node_type_id") REFERENCES "public"."node_type"("novel_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node" ADD CONSTRAINT "node_novel_level_fk" FOREIGN KEY ("novel_id","level_id") REFERENCES "public"."level"("novel_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "node_type_novel_id_sort_order_unique" ON "node_type" USING btree ("novel_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "volume_novel_id_sort_order_unique" ON "volume" USING btree ("novel_id","sort_order");--> statement-breakpoint
ALTER TABLE "node_type" ADD CONSTRAINT "node_type_color_valid" CHECK ("node_type"."color" is null or "node_type"."color" in ('primary', 'secondary', 'info', 'success', 'warning', 'error', 'neutral'));--> statement-breakpoint
ALTER TABLE "node_type" ADD CONSTRAINT "node_type_sort_order_nonnegative" CHECK ("node_type"."sort_order" >= 0);--> statement-breakpoint
ALTER TABLE "novel" ADD CONSTRAINT "novel_status_valid" CHECK ("novel"."status" in ('draft', 'serializing', 'completed'));--> statement-breakpoint
ALTER TABLE "novel" ADD CONSTRAINT "novel_genre_valid" CHECK ("novel"."genre" is null or "novel"."genre" in ('东方悬疑', '东方奇幻', '悬疑推理', '公路奇幻', '都市', '科幻', '历史'));--> statement-breakpoint
ALTER TABLE "novel" ADD CONSTRAINT "novel_target_words_nonnegative" CHECK ("novel"."target_words" >= 0);--> statement-breakpoint
ALTER TABLE "novel" ADD CONSTRAINT "novel_word_count_nonnegative" CHECK ("novel"."word_count" >= 0);--> statement-breakpoint
ALTER TABLE "novel" ADD CONSTRAINT "novel_chapter_count_nonnegative" CHECK ("novel"."chapter_count" >= 0);--> statement-breakpoint
ALTER TABLE "volume" ADD CONSTRAINT "volume_sort_order_nonnegative" CHECK ("volume"."sort_order" >= 0);
