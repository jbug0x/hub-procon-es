# 0012 — Página "Servidor" no painel, alimentada por um coletor no próprio servidor

**Status:** Aceita · **Data:** 2026-12-18

## Contexto

Com o Hub no ar no servidor da Prodest (`PROSRVPRAPP02`), o usuário quer acompanhar o servidor pela web: disco, memória, CPU, se os serviços estão de pé, se o backup diário rodou e se há atualizações pendentes. As opções avaliadas foram:

1. **Página no painel do Hub**, com os dados coletados por um script no servidor.
2. **Cockpit** (pacote oficial do Ubuntu, porta 9090): pronto e completo, mas abre uma porta nova com poder de root pelo navegador (inclusive terminal), com login de usuário do Linux.
3. Os dois.

O usuário escolheu a opção 1 em 2026-12-18.

## Decisão

- Um script **`infra/producao/status.py`** (só biblioteca padrão do Python, que vem no Ubuntu) roda pelo cron do root a cada 5 minutos e grava `/var/lib/hub-procon-es/status/status.json`: sistema, carga, memória, disco, estado dos containers do compose, backups em `/var/backups/hub-procon-es` e atualizações do apt (simulação, no máximo de hora em hora, sem baixar nada).
- A API recebe essa pasta **só para leitura** (`SERVER_STATUS_FILE`). Ela **não** ganha acesso ao socket do Docker nem a nada do sistema: o que a página mostra sai só do arquivo, mais o tamanho do banco (consultado ao vivo).
- **`GET /admin/server`**, só para o perfil `admin`. A API valida o arquivo com o schema de `packages/shared` (`serverStatusFileSchema`, versão 1) e calcula os alertas: coleta parada há mais de 15 min, serviço parado ou sem saúde, migrations com erro, disco a partir de 85% (grave a partir de 95%), memória livre abaixo de 10%, backup ausente ou com mais de 26 horas, atualizações de segurança e reinício pendentes.
- Só leitura: nada é gravado e, portanto, não há registro de auditoria.
- Sem o arquivo (desenvolvimento), a página avisa e mostra só o tamanho do banco.

## Consequências

- Nenhuma porta nova, nenhum serviço novo exposto, nenhuma dependência nova.
- Os dados têm até 5 minutos de atraso; o botão "Atualizar" relê o arquivo, não força uma coleta.
- O cron do `status.py` faz parte da implantação (roteiro em `infra/producao/README.md`). Se ele parar, a página mostra o alerta de dados parados.
- Mudança no formato do arquivo exige subir `version` e tratar as duas versões na API.
- Não há histórico (gráfico ao longo do tempo) nem aviso ativo (e-mail): só a situação atual, quando alguém abre a página.
