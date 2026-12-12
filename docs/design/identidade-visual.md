# Identidade visual do hub

Referência visual: o site institucional [procon.es.gov.br](https://procon.es.gov.br). O hub deve ser reconhecido como "coisa do Procon".
Página visual com paleta, contrastes e telas de exemplo: [identidade-visual.html](identidade-visual.html) (abrir no navegador).

Escopo: hub (tela inicial, ranking, fim de jogo, registro, componentes compartilhados) e painel web. **Cada jogo terá layout próprio**, combinado separadamente; os jogos usam apenas as cores e componentes compartilhados daqui.

## Cores de origem (medidas no site em 2026-12-11)

| Cor         | Hex       | Origem                                          |
| ----------- | --------- | ----------------------------------------------- |
| Azul Procon | `#004890` | Logo (texto "procon" e losango) — cor principal |
| Dourado     | `#c09820` | Detalhe da logo — acento                        |
| Petróleo    | `#0080a5` | Barra do portal do Governo do ES — apoio        |
| Rosa        | `#c86673` | Faixa de menu do site — só detalhe decorativo   |

Valores da logo medidos de um PNG: se houver manual de marca com códigos oficiais, ele prevalece e a paleta é recalculada.

## Escalas

Calculadas em OKLCH, 50 (mais claro) a 900 (mais escuro). A cor de origem ocupa o degrau indicado.

| Escala   | 50        | 100       | 200       | 300       | 400           | 500           | 600       | 700           | 800       | 900       |
| -------- | --------- | --------- | --------- | --------- | ------------- | ------------- | --------- | ------------- | --------- | --------- |
| azul     | `#f1f7ff` | `#e2ecf9` | `#c9d9ed` | `#a9c0de` | `#7d9ec9`     | `#517cb3`     | `#3164a3` | **`#004890`** | `#013974` | `#002550` |
| dourado  | `#fff6e1` | `#ffe9b6` | `#f1d58e` | `#dbba64` | **`#c09820`** | `#95761c`     | `#796018` | `#5e4a14`     | `#473911` | `#2f250c` |
| petroleo | `#edf9fe` | `#d3f1fe` | `#b4dff3` | `#90c7df` | `#5da6c4`     | **`#0080a5`** | `#036d8d` | `#03556f`     | `#034155` | `#002b3a` |
| rosa     | `#fff4f4` | `#ffe3e5` | `#ffc7cb` | `#f2a6ad` | `#d77d87`     | **`#c86673`** | `#934953` | `#733840`     | `#592a30` | `#3c1a1f` |
| sucesso  | `#e7feeb` | `#d8f4dc` | `#bfe2c5` | `#9dcba6` | `#6fac7c`     | `#3f8d54`     | `#1d7d3e` | `#0d5d2a`     | `#02471e` | `#003011` |
| erro     | `#fff4f2` | `#ffe4e1` | `#ffc8c1` | `#f4a79d` | `#dd7b71`     | `#c54e46`     | `#b6322d` | `#8a201d`     | `#6d1312` | `#4d0606` |
| neutro   | `#f7fafe` | `#eef4fc` | `#e1e7ee` | `#ccd1d9` | `#a0a5ac`     | `#767b81`     | `#565b62` | `#3e4349`     | `#272c31` | `#15191e` |

Neutros levemente azulados (matiz do azul Procon). Branco puro: `#ffffff`.

## Papéis (tokens semânticos)

| Token            | Valor                              | Uso                                                             |
| ---------------- | ---------------------------------- | --------------------------------------------------------------- |
| `primaria`       | azul-700                           | Cabeçalho, faixa, botão principal, pódio                        |
| `primaria-hover` | azul-800                           | Pressionado / faixa do hub                                      |
| `primaria-suave` | azul-50                            | Fundos de ícone, realces leves                                  |
| `acento`         | dourado-400                        | Ranking, recordes, botão de destaque. Texto sobre ele: azul-900 |
| `apoio`          | petroleo-500                       | Rodapé (600), botões secundários de informação                  |
| `detalhe`        | rosa-500                           | **Só decorativo**: sublinhado de títulos de seção, como no site |
| `sucesso`        | sucesso-600                        | Resposta certa, sincronizado                                    |
| `erro`           | erro-600                           | Resposta errada, apelido recusado                               |
| `texto`          | neutro-800                         | Corpo                                                           |
| `texto-titulo`   | neutro-700                         | Títulos de seção                                                |
| `texto-suave`    | neutro-600                         | Descrições                                                      |
| `fundo`          | neutro-50                          | Fundo das telas                                                 |
| `card`           | branco                             | Cards                                                           |
| `borda`          | neutro-200                         | Divisórias                                                      |
| Medalhas         | dourado-300, neutro-200, `#d9a77c` | Ouro, prata, bronze no ranking                                  |

## Contrastes verificados (WCAG)

| Combinação                 | Contraste | Nível                                                            |
| -------------------------- | --------- | ---------------------------------------------------------------- |
| Branco sobre azul-700      | 9,0       | AAA                                                              |
| Azul-900 sobre dourado-400 | 5,6       | AA                                                               |
| Branco sobre petróleo-600  | 5,9       | AA                                                               |
| Branco sobre sucesso-600   | 5,2       | AA                                                               |
| Branco sobre erro-600      | 6,0       | AA                                                               |
| Neutro-800 sobre neutro-50 | 13,5      | AAA                                                              |
| Branco sobre rosa-500      | 3,7       | **Reprovado para texto comum** — por isso o rosa é só decorativo |
| Dourado-400 sobre azul-700 | 3,3       | Só texto grande ou elementos gráficos                            |

## Padrões herdados do site

- **Cabeçalho:** fundo branco com formas geométricas diagonais em tons de azul à direita; logo do Procon-ES à esquerda; "Governo do Estado do Espírito Santo" à direita.
- **Títulos de seção:** caixa alta, negrito, cinza escuro, com um traço rosa curto embaixo.
- **Cards:** brancos, cantos arredondados (12px), sombra suave `0 1px 6px 1px rgb(0 0 0 / .10)`, ícone no topo e texto centralizado (como "Serviços para o consumidor").
- **Rodapé:** faixa petróleo com o nome do instituto.
- **Tipografia:** Open Sans (a mesma do site), arquivos **empacotados** no app e no painel (licença SIL OFL), nunca do Google Fonts. Corpo de texto em 18px no tablet.

## Regras para o tablet (quiosque)

- Alvos de toque com no mínimo 48dp; botões principais com 52px de altura ou mais.
- Apelido digitado num teclado próprio, grande, só A–Z (sem o teclado do Android).
- Nenhuma cor nova direto no código: usar os tokens de `packages/ui`. Se faltar uma cor, adicioná-la aqui e lá.

## Pendências

- Arquivo oficial da logo do Procon-ES (e do brasão do governo, se for usado) em alta resolução / SVG, para empacotar no app.
- Arquivos da fonte Open Sans para empacotar.
- Confirmar se existe manual de marca com códigos oficiais.
