// Gerado por scripts/embed-migrations.mjs a partir de drizzle/. Não edite à mão.
export const MIGRATIONS: readonly { tag: string; statements: readonly string[] }[] = [
  {
    tag: "0000_inicial",
    statements: [
      "CREATE TABLE `assets` (\n\t`sha256` text PRIMARY KEY NOT NULL,\n\t`mime` text NOT NULL,\n\t`size` integer NOT NULL,\n\t`downloaded_at` text\n);",
      "CREATE TABLE `game_content` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`game_id` text NOT NULL,\n\t`data` text,\n\t`sort_order` integer NOT NULL,\n\t`version` integer NOT NULL\n);",
      "CREATE INDEX `game_content_game_idx` ON `game_content` (`game_id`,`sort_order`);",
      "CREATE TABLE `games` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`slug` text NOT NULL,\n\t`type_id` text NOT NULL,\n\t`title` text NOT NULL,\n\t`description` text NOT NULL,\n\t`cover_sha256` text,\n\t`status` text NOT NULL,\n\t`sort_order` integer NOT NULL,\n\t`config` text,\n\t`version` integer NOT NULL,\n\t`updated_at` text NOT NULL\n);",
      "CREATE TABLE `meta` (\n\t`key` text PRIMARY KEY NOT NULL,\n\t`value` text NOT NULL\n);",
      "CREATE TABLE `play_events` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`game_id` text NOT NULL,\n\t`kind` text NOT NULL,\n\t`at` text NOT NULL\n);",
      "CREATE INDEX `play_events_at_idx` ON `play_events` (`at`);",
      "CREATE TABLE `scores` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`game_id` text NOT NULL,\n\t`nickname` text NOT NULL,\n\t`points` integer NOT NULL,\n\t`played_at` text NOT NULL,\n\t`synced_at` text,\n\t`rejected_reason` text\n);",
      "CREATE INDEX `scores_queue_idx` ON `scores` (`synced_at`,`played_at`);",
      "CREATE INDEX `scores_ranking_idx` ON `scores` (`game_id`,`points`);",
      "CREATE TABLE `sync_log` (\n\t`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,\n\t`at` text NOT NULL,\n\t`level` text NOT NULL,\n\t`message` text NOT NULL\n);",
    ],
  },
  {
    tag: "0001_imagens_tentativas",
    statements: [
      "ALTER TABLE `assets` ADD `attempts` integer DEFAULT 0 NOT NULL;",
      "ALTER TABLE `assets` ADD `last_attempt_at` text;",
    ],
  },
  {
    tag: "0002_publico_do_jogo",
    statements: [
      "ALTER TABLE `games` ADD `audience` text DEFAULT 'todos' NOT NULL;",
      "-- Campo novo de conteúdo: zera a versão local para o tablet baixar tudo de novo na\n-- próxima sincronização (senão os jogos antigos ficariam sem o público).\nUPDATE `meta` SET `value` = '0' WHERE `key` = 'contentVersion';",
    ],
  },
  {
    tag: "0003_moderacao_do_ranking",
    statements: [
      "ALTER TABLE `scores` ADD `hidden_at` text;",
      "-- Moderação do ranking (ADR 0010): zera a versão local para o tablet receber de novo todas\n-- as moderações das pontuações dele. Um APK antigo pode ter sincronizado depois de uma\n-- pontuação ser ocultada e descartado o aviso (campo que ele não conhecia).\nUPDATE `meta` SET `value` = '0' WHERE `key` = 'contentVersion';",
    ],
  },
];
