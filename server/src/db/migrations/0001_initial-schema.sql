CREATE TYPE "public"."camera_movement" AS ENUM('STATIC', 'PAN', 'TILT', 'DOLLY', 'HANDHELD', 'GIMBAL', 'DRONE');--> statement-breakpoint
CREATE TYPE "public"."scene_setting" AS ENUM('INT', 'EXT');--> statement-breakpoint
CREATE TYPE "public"."shot_size" AS ENUM('EWS', 'WS', 'MS', 'MCU', 'CU', 'ECU', 'INSERT');--> statement-breakpoint
CREATE TYPE "public"."shot_status" AS ENUM('PLANNED', 'DONE', 'CUT');--> statement-breakpoint
CREATE TYPE "public"."time_of_day" AS ENUM('DAY', 'NIGHT', 'DAWN', 'DUSK');--> statement-breakpoint
CREATE TABLE "day_shots" (
	"shoot_day_id" uuid NOT NULL,
	"shot_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "day_shots_shoot_day_id_shot_id_pk" PRIMARY KEY("shoot_day_id","shot_id"),
	CONSTRAINT "day_shots_shot_unique" UNIQUE("shot_id"),
	CONSTRAINT "day_shots_day_position_unique" UNIQUE("shoot_day_id","position"),
	CONSTRAINT "day_shots_position_non_negative" CHECK ("day_shots"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"title" text NOT NULL,
	"logline" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scenes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"number" text NOT NULL,
	"setting" "scene_setting" NOT NULL,
	"time_of_day" time_of_day NOT NULL,
	"location_name" text NOT NULL,
	"synopsis" text,
	CONSTRAINT "scenes_project_number_unique" UNIQUE("project_id","number")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" json NOT NULL,
	"expire" timestamp (6) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shoot_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"date" date NOT NULL,
	"call_time" time NOT NULL,
	"shooting_starts" time NOT NULL,
	"planned_wrap" time,
	"location_label" text NOT NULL,
	"place_name" text NOT NULL,
	"latitude" numeric(8, 5) NOT NULL,
	"longitude" numeric(8, 5) NOT NULL,
	"timezone" text NOT NULL,
	"share_token" text,
	CONSTRAINT "shoot_days_share_token_unique" UNIQUE("share_token"),
	CONSTRAINT "shoot_days_latitude_range" CHECK ("shoot_days"."latitude" BETWEEN -90 AND 90),
	CONSTRAINT "shoot_days_longitude_range" CHECK ("shoot_days"."longitude" BETWEEN -180 AND 180)
);
--> statement-breakpoint
CREATE TABLE "shots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scene_id" uuid NOT NULL,
	"code" text NOT NULL,
	"size" "shot_size" NOT NULL,
	"lens_mm" integer,
	"movement" "camera_movement" DEFAULT 'STATIC' NOT NULL,
	"est_minutes" integer NOT NULL,
	"notes" text,
	"status" "shot_status" DEFAULT 'PLANNED' NOT NULL,
	CONSTRAINT "shots_scene_code_unique" UNIQUE("scene_id","code"),
	CONSTRAINT "shots_est_minutes_range" CHECK ("shots"."est_minutes" BETWEEN 1 AND 480)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" "citext" NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "weather_cache" (
	"lat_key" numeric(5, 2) NOT NULL,
	"lon_key" numeric(5, 2) NOT NULL,
	"date" date NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	"payload" jsonb NOT NULL,
	CONSTRAINT "weather_cache_lat_key_lon_key_date_pk" PRIMARY KEY("lat_key","lon_key","date")
);
--> statement-breakpoint
ALTER TABLE "day_shots" ADD CONSTRAINT "day_shots_shoot_day_id_shoot_days_id_fk" FOREIGN KEY ("shoot_day_id") REFERENCES "public"."shoot_days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_shots" ADD CONSTRAINT "day_shots_shot_id_shots_id_fk" FOREIGN KEY ("shot_id") REFERENCES "public"."shots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenes" ADD CONSTRAINT "scenes_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shoot_days" ADD CONSTRAINT "shoot_days_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shots" ADD CONSTRAINT "shots_scene_id_scenes_id_fk" FOREIGN KEY ("scene_id") REFERENCES "public"."scenes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "projects_owner_id_idx" ON "projects" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "IDX_session_expire" ON "session" USING btree ("expire");--> statement-breakpoint
CREATE INDEX "shoot_days_project_id_idx" ON "shoot_days" USING btree ("project_id");