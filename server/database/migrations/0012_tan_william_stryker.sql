ALTER TABLE "task" ALTER COLUMN "goal_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "chapter_id" integer;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_novel_chapter_fk" FOREIGN KEY ("novel_id","chapter_id") REFERENCES "public"."chapter"("novel_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "task_novel_chapter_idx" ON "task" USING btree ("novel_id","chapter_id");