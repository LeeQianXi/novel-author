CREATE TABLE "scheduling_event" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"novel_id" integer NOT NULL,
	"member_id" varchar(40) NOT NULL,
	"task_id" varchar(64),
	"kind" varchar(30) NOT NULL,
	"note" text NOT NULL,
	"from_name" varchar(200),
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scheduling_event_kind_valid" CHECK ("scheduling_event"."kind" in ('interrupt', 'pause', 'resume', 'retry', 'message', 'soft-interrupt', 'leader-report'))
);
--> statement-breakpoint
ALTER TABLE "task" DROP CONSTRAINT "task_status_valid";--> statement-breakpoint
ALTER TABLE "scheduling_event" ADD CONSTRAINT "scheduling_event_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduling_event" ADD CONSTRAINT "scheduling_event_task_id_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."task"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scheduling_event_member_idx" ON "scheduling_event" USING btree ("novel_id","member_id","created_at");--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_status_valid" CHECK ("task"."status" in ('queued', 'running', 'blocked', 'paused', 'cancelled', 'done', 'failed'));