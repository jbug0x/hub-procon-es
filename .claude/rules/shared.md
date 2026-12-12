---
paths:
  - "packages/shared/**"
---

# Regras do pacote shared

- Usado pelo tablet (React Native), pelo painel (web) e pela API (Node): **sem** dependência de React, React Native, DOM ou módulos do Node (`fs`, `crypto` do Node etc.).
- Contém schemas Zod, tipos derivados deles (`z.infer`), constantes e funções puras.
- O filtro de apelidos fica aqui e é a única implementação usada no projeto. Toda mudança nele precisa de teste cobrindo: termo exato, termo dentro do apelido, troca de número por letra, letras repetidas, acentos.
- A lista de bloqueio é um arquivo de dados separado do código do filtro.
