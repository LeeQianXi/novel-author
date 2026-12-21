CREATE TABLE "model_pool" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"role" varchar(20) NOT NULL,
	"provider_model" varchar(300) NOT NULL,
	"scale" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_pool_role_valid" CHECK ("model_pool"."role" in ('planner', 'worker', 'checker')),
	CONSTRAINT "model_pool_provider_model_not_blank" CHECK (btrim("model_pool"."provider_model") <> ''),
	CONSTRAINT "model_pool_scale_valid" CHECK ("model_pool"."scale" >= 1 and "model_pool"."scale" <= 16)
);
--> statement-breakpoint
CREATE TABLE "workspace_setting" (
	"id" varchar(32) PRIMARY KEY DEFAULT 'default' NOT NULL,
	"default_genre" varchar(50) DEFAULT 'eastern_mystery' NOT NULL,
	"default_target_words" integer DEFAULT 200000 NOT NULL,
	"task_refresh_seconds" integer DEFAULT 5 NOT NULL,
	"embedding_provider_model" varchar(300),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_setting_singleton" CHECK ("workspace_setting"."id" = 'default'),
	CONSTRAINT "workspace_setting_default_target_words_positive" CHECK ("workspace_setting"."default_target_words" > 0),
	CONSTRAINT "workspace_setting_task_refresh_seconds_valid" CHECK ("workspace_setting"."task_refresh_seconds" >= 1 and "workspace_setting"."task_refresh_seconds" <= 60),
	CONSTRAINT "workspace_setting_embedding_provider_model_not_blank" CHECK ("workspace_setting"."embedding_provider_model" is null or btrim("workspace_setting"."embedding_provider_model") <> '')
);
--> statement-breakpoint
CREATE TABLE "checker_call_log" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"novel_id" integer NOT NULL,
	"approval_id" varchar(64) NOT NULL,
	"model" varchar(200) NOT NULL,
	"provider_id" varchar(64),
	"model_id" varchar(200),
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"success" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "checker_call_log_model_not_blank" CHECK (btrim("checker_call_log"."model") <> ''),
	CONSTRAINT "checker_call_log_model_ref_complete" CHECK (("checker_call_log"."provider_id" is null) = ("checker_call_log"."model_id" is null)),
	CONSTRAINT "checker_call_log_input_tokens_nonnegative" CHECK ("checker_call_log"."input_tokens" >= 0),
	CONSTRAINT "checker_call_log_output_tokens_nonnegative" CHECK ("checker_call_log"."output_tokens" >= 0),
	CONSTRAINT "checker_call_log_latency_nonnegative" CHECK ("checker_call_log"."latency_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "planner_call_log" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"novel_id" integer NOT NULL,
	"goal_id" integer NOT NULL,
	"model" varchar(200) NOT NULL,
	"provider_id" varchar(64),
	"model_id" varchar(200),
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"success" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "planner_call_log_model_not_blank" CHECK (btrim("planner_call_log"."model") <> ''),
	CONSTRAINT "planner_call_log_model_ref_complete" CHECK (("planner_call_log"."provider_id" is null) = ("planner_call_log"."model_id" is null)),
	CONSTRAINT "planner_call_log_input_tokens_nonnegative" CHECK ("planner_call_log"."input_tokens" >= 0),
	CONSTRAINT "planner_call_log_output_tokens_nonnegative" CHECK ("planner_call_log"."output_tokens" >= 0),
	CONSTRAINT "planner_call_log_latency_nonnegative" CHECK ("planner_call_log"."latency_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "worker_call_log" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"novel_id" integer NOT NULL,
	"task_id" varchar(64) NOT NULL,
	"model" varchar(200) NOT NULL,
	"provider_id" varchar(64),
	"model_id" varchar(200),
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"success" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "worker_call_log_model_not_blank" CHECK (btrim("worker_call_log"."model") <> ''),
	CONSTRAINT "worker_call_log_model_ref_complete" CHECK (("worker_call_log"."provider_id" is null) = ("worker_call_log"."model_id" is null)),
	CONSTRAINT "worker_call_log_input_tokens_nonnegative" CHECK ("worker_call_log"."input_tokens" >= 0),
	CONSTRAINT "worker_call_log_output_tokens_nonnegative" CHECK ("worker_call_log"."output_tokens" >= 0),
	CONSTRAINT "worker_call_log_latency_nonnegative" CHECK ("worker_call_log"."latency_ms" >= 0)
);
--> statement-breakpoint
ALTER TABLE "call_log" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "conversation" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "leader_goal" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "role_binding" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "scheduling_event" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "call_log" CASCADE;--> statement-breakpoint
DROP TABLE "conversation" CASCADE;--> statement-breakpoint
DROP TABLE "leader_goal" CASCADE;--> statement-breakpoint
DROP TABLE "role_binding" CASCADE;--> statement-breakpoint
DROP TABLE "scheduling_event" CASCADE;--> statement-breakpoint
ALTER TABLE "approval" DROP CONSTRAINT "approval_status_valid";--> statement-breakpoint
ALTER TABLE "novel" DROP CONSTRAINT "novel_genre_valid";--> statement-breakpoint
ALTER TABLE "task" DROP CONSTRAINT "task_model_not_blank";--> statement-breakpoint
ALTER TABLE "task" DROP CONSTRAINT "task_role_valid";--> statement-breakpoint
ALTER TABLE "task" DROP CONSTRAINT "task_model_ref_complete";--> statement-breakpoint
ALTER TABLE "chapter_embedding" DROP CONSTRAINT "chapter_embedding_provider_model_fk";
--> statement-breakpoint
ALTER TABLE "node_embedding" DROP CONSTRAINT "node_embedding_provider_model_fk";
--> statement-breakpoint
ALTER TABLE "task" DROP CONSTRAINT "task_provider_model_fk";
--> statement-breakpoint
DROP INDEX "chapter_embedding_provider_model_idx";--> statement-breakpoint
DROP INDEX "node_embedding_provider_model_idx";--> statement-breakpoint
DROP INDEX "task_role_status_idx";--> statement-breakpoint
DROP INDEX "task_provider_model_idx";--> statement-breakpoint
DROP INDEX "chapter_embedding_chunk_unique";--> statement-breakpoint
DROP INDEX "node_embedding_chunk_unique";--> statement-breakpoint
ALTER TABLE "approval" ALTER COLUMN "status" SET DEFAULT 'queued';--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "task_id" varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "review" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "goal" ADD COLUMN "status" varchar(20) DEFAULT 'queued' NOT NULL;--> statement-breakpoint
ALTER TABLE "goal" ADD COLUMN "summary" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "checker_call_log" ADD CONSTRAINT "checker_call_log_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checker_call_log" ADD CONSTRAINT "checker_call_log_approval_id_approval_id_fk" FOREIGN KEY ("approval_id") REFERENCES "public"."approval"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checker_call_log" ADD CONSTRAINT "checker_call_log_provider_model_fk" FOREIGN KEY ("provider_id","model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_call_log" ADD CONSTRAINT "planner_call_log_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_call_log" ADD CONSTRAINT "planner_call_log_novel_goal_fk" FOREIGN KEY ("novel_id","goal_id") REFERENCES "public"."goal"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_call_log" ADD CONSTRAINT "planner_call_log_provider_model_fk" FOREIGN KEY ("provider_id","model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_call_log" ADD CONSTRAINT "worker_call_log_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_call_log" ADD CONSTRAINT "worker_call_log_task_id_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."task"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worker_call_log" ADD CONSTRAINT "worker_call_log_provider_model_fk" FOREIGN KEY ("provider_id","model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "model_pool_role_provider_model_unique" ON "model_pool" USING btree ("role","provider_model");--> statement-breakpoint
CREATE INDEX "model_pool_role_idx" ON "model_pool" USING btree ("role");--> statement-breakpoint
CREATE INDEX "checker_call_log_novel_id_idx" ON "checker_call_log" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "checker_call_log_approval_id_idx" ON "checker_call_log" USING btree ("approval_id");--> statement-breakpoint
CREATE INDEX "checker_call_log_created_at_idx" ON "checker_call_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "checker_call_log_provider_model_idx" ON "checker_call_log" USING btree ("provider_id","model_id");--> statement-breakpoint
CREATE INDEX "planner_call_log_novel_id_idx" ON "planner_call_log" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "planner_call_log_goal_id_idx" ON "planner_call_log" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "planner_call_log_created_at_idx" ON "planner_call_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "planner_call_log_provider_model_idx" ON "planner_call_log" USING btree ("provider_id","model_id");--> statement-breakpoint
CREATE INDEX "worker_call_log_novel_id_idx" ON "worker_call_log" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "worker_call_log_task_id_idx" ON "worker_call_log" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "worker_call_log_created_at_idx" ON "worker_call_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "worker_call_log_provider_model_idx" ON "worker_call_log" USING btree ("provider_id","model_id");--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_task_id_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."task"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "approval_task_id_idx" ON "approval" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "goal_status_idx" ON "goal" USING btree ("status");--> statement-breakpoint
CREATE INDEX "task_status_idx" ON "task" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "chapter_embedding_chunk_unique" ON "chapter_embedding" USING btree ("chapter_id","chunk_index");--> statement-breakpoint
CREATE UNIQUE INDEX "node_embedding_chunk_unique" ON "node_embedding" USING btree ("node_id","chunk_index");--> statement-breakpoint
ALTER TABLE "chapter_embedding" DROP COLUMN "provider_id";--> statement-breakpoint
ALTER TABLE "chapter_embedding" DROP COLUMN "model_id";--> statement-breakpoint
ALTER TABLE "node_embedding" DROP COLUMN "provider_id";--> statement-breakpoint
ALTER TABLE "node_embedding" DROP COLUMN "model_id";--> statement-breakpoint
ALTER TABLE "task" DROP COLUMN "role";--> statement-breakpoint
ALTER TABLE "task" DROP COLUMN "model";--> statement-breakpoint
ALTER TABLE "task" DROP COLUMN "provider_id";--> statement-breakpoint
ALTER TABLE "task" DROP COLUMN "model_id";--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_status_valid" CHECK ("approval"."status" in ('queued', 'running', 'blocked', 'changes_requested', 'pending', 'approved', 'rejected'));--> statement-breakpoint
ALTER TABLE "goal" ADD CONSTRAINT "goal_status_valid" CHECK ("goal"."status" in ('queued', 'running', 'blocked', 'paused', 'cancelled', 'done', 'failed'));