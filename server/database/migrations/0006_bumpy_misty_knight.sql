CREATE TABLE "approval" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"novel_id" integer NOT NULL,
	"kind" varchar(30) NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"source" varchar(200) DEFAULT '' NOT NULL,
	"risk" varchar(20) DEFAULT 'low' NOT NULL,
	"evidence" text DEFAULT '' NOT NULL,
	"diff" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_title_not_blank" CHECK (btrim("approval"."title") <> ''),
	CONSTRAINT "approval_kind_valid" CHECK ("approval"."kind" in ('setting_change', 'chapter_submit', 'new_node', 'state_extraction')),
	CONSTRAINT "approval_risk_valid" CHECK ("approval"."risk" in ('low', 'medium', 'high')),
	CONSTRAINT "approval_status_valid" CHECK ("approval"."status" in ('pending', 'approved', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "call_log" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"novel_id" integer NOT NULL,
	"task_id" varchar(64),
	"role" varchar(40) NOT NULL,
	"model" varchar(200) NOT NULL,
	"provider_id" varchar(64),
	"model_id" varchar(200),
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"success" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "call_log_role_valid" CHECK ("call_log"."role" in ('lead_editor', 'author', 'continuity_reviewer', 'state_extractor', 'style_editor', 'worldbuilding_manager', 'embedding')),
	CONSTRAINT "call_log_model_not_blank" CHECK (btrim("call_log"."model") <> ''),
	CONSTRAINT "call_log_model_ref_complete" CHECK (("call_log"."provider_id" is null) = ("call_log"."model_id" is null)),
	CONSTRAINT "call_log_input_tokens_nonnegative" CHECK ("call_log"."input_tokens" >= 0),
	CONSTRAINT "call_log_output_tokens_nonnegative" CHECK ("call_log"."output_tokens" >= 0),
	CONSTRAINT "call_log_latency_nonnegative" CHECK ("call_log"."latency_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "conversation" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "conversation_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"task_id" varchar(64) NOT NULL,
	"novel_id" integer NOT NULL,
	"goal_id" integer NOT NULL,
	"member_id" varchar(40) NOT NULL,
	"messages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversation_member_id_not_blank" CHECK (btrim("conversation"."member_id") <> '')
);
--> statement-breakpoint
CREATE TABLE "goal" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "goal_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"novel_id" integer NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text NOT NULL,
	"chapter_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_title_not_blank" CHECK (btrim("goal"."title") <> ''),
	CONSTRAINT "goal_description_not_blank" CHECK (btrim("goal"."description") <> '')
);
--> statement-breakpoint
CREATE TABLE "leader_goal" (
	"novel_id" integer NOT NULL,
	"member_id" varchar(64) NOT NULL,
	"goal_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leader_goal_novel_id_member_id_pk" PRIMARY KEY("novel_id","member_id"),
	CONSTRAINT "leader_goal_member_id_not_blank" CHECK (btrim("leader_goal"."member_id") <> '')
);
--> statement-breakpoint
CREATE TABLE "task" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"novel_id" integer NOT NULL,
	"goal_id" integer NOT NULL,
	"title" varchar(200) NOT NULL,
	"role" varchar(40) NOT NULL,
	"model" varchar(200) NOT NULL,
	"provider_id" varchar(64),
	"model_id" varchar(200),
	"status" varchar(20) DEFAULT 'queued' NOT NULL,
	"progress" integer,
	"summary" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_title_not_blank" CHECK (btrim("task"."title") <> ''),
	CONSTRAINT "task_model_not_blank" CHECK (btrim("task"."model") <> ''),
	CONSTRAINT "task_role_valid" CHECK ("task"."role" in ('lead_editor', 'author', 'continuity_reviewer', 'state_extractor', 'style_editor', 'worldbuilding_manager', 'embedding')),
	CONSTRAINT "task_status_valid" CHECK ("task"."status" in ('queued', 'running', 'blocked', 'done', 'failed')),
	CONSTRAINT "task_progress_valid" CHECK ("task"."progress" is null or ("task"."progress" >= 0 and "task"."progress" <= 100)),
	CONSTRAINT "task_model_ref_complete" CHECK (("task"."provider_id" is null) = ("task"."model_id" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "goal_novel_id_id_unique" ON "goal" USING btree ("novel_id","id");--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "call_log" ADD CONSTRAINT "call_log_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "call_log" ADD CONSTRAINT "call_log_task_id_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."task"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "call_log" ADD CONSTRAINT "call_log_provider_model_fk" FOREIGN KEY ("provider_id","model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_task_fk" FOREIGN KEY ("task_id") REFERENCES "public"."task"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_novel_goal_fk" FOREIGN KEY ("novel_id","goal_id") REFERENCES "public"."goal"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal" ADD CONSTRAINT "goal_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal" ADD CONSTRAINT "goal_chapter_id_chapter_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapter"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leader_goal" ADD CONSTRAINT "leader_goal_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leader_goal" ADD CONSTRAINT "leader_goal_novel_goal_fk" FOREIGN KEY ("novel_id","goal_id") REFERENCES "public"."goal"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_novel_goal_fk" FOREIGN KEY ("novel_id","goal_id") REFERENCES "public"."goal"("novel_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_provider_model_fk" FOREIGN KEY ("provider_id","model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "approval_novel_id_idx" ON "approval" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "approval_status_idx" ON "approval" USING btree ("status");--> statement-breakpoint
CREATE INDEX "call_log_novel_id_idx" ON "call_log" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "call_log_task_id_idx" ON "call_log" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "call_log_created_at_idx" ON "call_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "call_log_provider_model_idx" ON "call_log" USING btree ("provider_id","model_id");--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_task_id_unique" ON "conversation" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "conversation_novel_id_idx" ON "conversation" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "conversation_novel_goal_idx" ON "conversation" USING btree ("novel_id","goal_id");--> statement-breakpoint
CREATE INDEX "goal_novel_id_idx" ON "goal" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "goal_chapter_id_idx" ON "goal" USING btree ("chapter_id");--> statement-breakpoint
CREATE INDEX "leader_goal_novel_goal_idx" ON "leader_goal" USING btree ("novel_id","goal_id");--> statement-breakpoint
CREATE INDEX "task_novel_id_idx" ON "task" USING btree ("novel_id");--> statement-breakpoint
CREATE INDEX "task_novel_goal_idx" ON "task" USING btree ("novel_id","goal_id");--> statement-breakpoint
CREATE INDEX "task_role_status_idx" ON "task" USING btree ("role","status");--> statement-breakpoint
CREATE INDEX "task_provider_model_idx" ON "task" USING btree ("provider_id","model_id");
