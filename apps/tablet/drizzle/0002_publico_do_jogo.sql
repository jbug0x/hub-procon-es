ALTER TABLE `games` ADD `audience` text DEFAULT 'todos' NOT NULL;--> statement-breakpoint
-- Campo novo de conteúdo: zera a versão local para o tablet baixar tudo de novo na
-- próxima sincronização (senão os jogos antigos ficariam sem o público).
UPDATE `meta` SET `value` = '0' WHERE `key` = 'contentVersion';
