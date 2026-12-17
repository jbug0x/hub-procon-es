ALTER TABLE `scores` ADD `hidden_at` text;--> statement-breakpoint
-- Moderação do ranking (ADR 0010): zera a versão local para o tablet receber de novo todas
-- as moderações das pontuações dele. Um APK antigo pode ter sincronizado depois de uma
-- pontuação ser ocultada e descartado o aviso (campo que ele não conhecia).
UPDATE `meta` SET `value` = '0' WHERE `key` = 'contentVersion';
