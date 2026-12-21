ALTER TABLE "approval" DROP CONSTRAINT "approval_kind_valid";--> statement-breakpoint
ALTER TABLE "approval" DROP CONSTRAINT "approval_task_id_task_id_fk";
--> statement-breakpoint
ALTER TABLE "goal" DROP CONSTRAINT "goal_chapter_id_chapter_id_fk";
--> statement-breakpoint
ALTER TABLE "workspace_setting" ALTER COLUMN "default_genre" SET DEFAULT '东方悬疑';--> statement-breakpoint
CREATE UNIQUE INDEX "task_novel_id_id_unique" ON "task" USING btree ("novel_id","id");--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_novel_task_fk" FOREIGN KEY ("novel_id","task_id") REFERENCES "public"."task"("novel_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal" ADD CONSTRAINT "goal_novel_chapter_fk" FOREIGN KEY ("novel_id","chapter_id") REFERENCES "public"."chapter"("novel_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_kind_valid" CHECK ("approval"."kind" in ('chapter_submit'));