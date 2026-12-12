# 0003 — Sem túnel externo na primeira versão

**Status:** Aceita · **Data:** 2026-12-11

## Contexto

Os tablets também vão a eventos externos. O Cloudflare Tunnel permitiria sincronizar de fora da rede sem abrir portas no firewall, mas o tráfego passaria descriptografado pela Cloudflare, e o uso de serviço de terceiro precisa do aval da Prodest. A prioridade é colocar o sistema para funcionar logo.

## Decisão

Na primeira versão, API e painel são acessíveis **apenas pela rede interna** do Procon-ES. Fora dela, o tablet funciona offline (ver [0005](0005-offline-first-com-fila.md)) e sincroniza quando volta.

## Consequências

- Durante eventos externos não há ranking geral nem atualização de conteúdo.
- O endereço da API é configurável no app, para que adotar um túnel depois seja só configuração.
- **Futuro:** se a Prodest liberar, avaliar Cloudflare Tunnel para a API e Cloudflare Access na frente do painel. Isso será registrado numa nova decisão que substitui esta.
