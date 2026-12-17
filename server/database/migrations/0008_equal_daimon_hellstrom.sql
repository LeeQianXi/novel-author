ALTER TABLE "conversation" ALTER COLUMN "task_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "conversation" ALTER COLUMN "goal_id" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_member_inbox_unique" ON "conversation" USING btree ("novel_id","member_id") WHERE "conversation"."task_id" is null;