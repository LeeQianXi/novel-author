CREATE TABLE "role_binding" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"novel_id" integer NOT NULL,
	"role" varchar(40) NOT NULL,
	"primary_provider_id" varchar(64) NOT NULL,
	"primary_model_id" varchar(200) NOT NULL,
	"backup_provider_id" varchar(64),
	"backup_model_id" varchar(200),
	"output" text DEFAULT '' NOT NULL,
	"permission" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "role_binding_role_valid" CHECK ("role_binding"."role" in ('lead_editor', 'author', 'continuity_reviewer', 'state_extractor', 'style_editor', 'worldbuilding_manager', 'embedding'))
);
--> statement-breakpoint
ALTER TABLE "novel" ADD COLUMN "external_id" varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE "novel" ADD COLUMN "cover" varchar(20) DEFAULT 'amber' NOT NULL;--> statement-breakpoint
ALTER TABLE "role_binding" ADD CONSTRAINT "role_binding_novel_id_novel_id_fk" FOREIGN KEY ("novel_id") REFERENCES "public"."novel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_binding" ADD CONSTRAINT "role_binding_primary_model_fk" FOREIGN KEY ("primary_provider_id","primary_model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_binding" ADD CONSTRAINT "role_binding_backup_model_fk" FOREIGN KEY ("backup_provider_id","backup_model_id") REFERENCES "public"."provider_model"("provider_id","model_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "role_binding_novel_id_role_unique" ON "role_binding" USING btree ("novel_id","role");--> statement-breakpoint
CREATE INDEX "role_binding_novel_id_idx" ON "role_binding" USING btree ("novel_id");--> statement-breakpoint
CREATE UNIQUE INDEX "novel_external_id_unique" ON "novel" USING btree ("external_id");--> statement-breakpoint
ALTER TABLE "novel" ADD CONSTRAINT "novel_cover_valid" CHECK ("novel"."cover" in ('amber', 'jade', 'indigo', 'rose'));