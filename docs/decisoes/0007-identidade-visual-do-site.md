# 0007 — Identidade visual baseada no site institucional

**Status:** Aceita · **Data:** 2026-12-11

## Contexto

O hub será usado pelo público em atendimentos e eventos. Quem joga precisa reconhecer que o aplicativo pertence ao Procon-ES.

## Decisão

- O hub e o painel seguem a identidade visual do site institucional (procon.es.gov.br): azul da logo (`#004890`) como cor principal, dourado da logo (`#c09820`) como acento, petróleo e rosa do site como apoio e detalhe.
- Os padrões de layout do site (cabeçalho com formas azuis, títulos de seção em caixa alta com traço, cards brancos arredondados com ícone) são reaproveitados no hub.
- Cada jogo terá layout próprio, definido separadamente, usando as cores e componentes compartilhados.
- Paleta, papéis das cores e contrastes ficam em [docs/design/identidade-visual.md](../design/identidade-visual.md).

## Consequências

- As cores viram tokens em `packages/ui`; nenhum app define cores soltas.
- Se o Procon-ES publicar um manual de marca com códigos diferentes, a paleta é recalculada a partir deles.
- Logo e fonte precisam ser empacotadas no app (ADR 0004).
