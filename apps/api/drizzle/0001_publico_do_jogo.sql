CREATE TYPE "public"."game_audience" AS ENUM('todos', 'criancas', 'idosos', 'adultos');--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "audience" "game_audience" DEFAULT 'todos' NOT NULL;