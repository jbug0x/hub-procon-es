# 0004 — Nenhum dado pessoal e nenhum serviço de terceiro

**Status:** Aceita · **Data:** 2026-12-11

## Contexto

O sistema pertence a um órgão público e é usado pelo público geral em atendimentos e eventos. Pela LGPD, a forma mais segura de tratar dados pessoais é não coletá-los.

## Decisão

**Dados de jogadores:**

- O único dado digitado é um apelido livre de até 5 letras, que não é ligado a nenhuma pessoa.
- Não coletar nome, CPF, e-mail, telefone, foto, voz, localização nem identificadores do aparelho (IMEI, número de série, ID de anúncio, MAC).
- O ID do tablet é um UUID gerado pelo próprio app na instalação.

**Serviços de terceiro:**

- Nenhum SDK ou serviço externo: sem Firebase, Google Analytics, Sentry em nuvem, CDNs ou fontes remotas.
- Sem EAS Build ou EAS Update: o APK é gerado localmente e distribuído manualmente.
- Fontes, ícones e imagens vão empacotados no app ou servidos pela nossa API.

**Usuários do painel:** são servidores do órgão; guardamos apenas usuário, hash de senha e perfil.

## Consequências

- Incluir qualquer dependência que faça chamada de rede externa exige uma nova decisão registrada.
- Diagnóstico de erros no tablet depende de log local (que pode ser enviado à nossa API na sincronização, sem dados pessoais).
