---
paths:
  - "apps/tablet/**"
---

# Regras do app do tablet

- **Offline-first sempre.** Nenhuma tela pode depender de rede para funcionar, exceto a aba "Geral" do ranking. Ler do SQLite local; a rede só serve para sincronizar.
- Falha de rede nunca vira erro na tela de jogo. Sincronização roda em segundo plano e falha em silêncio (registra em log local).
- Toda pontuação e evento recebe UUID (v4) no momento em que acontece e vai para a fila local. Só sai da fila quando a API confirmar o ID.
- O endereço da API vem da configuração do tablet (definida no registro), nunca fixo no código.
- Token do aparelho fica no armazenamento seguro (`expo-secure-store`), nunca no SQLite ou em log.
- Proibido ler identificadores do aparelho (IMEI, serial, ID de anúncio, MAC) ou pedir permissões de localização, câmera, microfone ou contatos.
- Nenhuma fonte, imagem ou ícone carregado de URL externa. Tudo empacotado ou vindo da nossa API (cache local por hash).
- Interface pensada para tablet em quiosque: alvos de toque grandes (mínimo 48dp), texto legível à distância, sem depender de teclado exceto no apelido.
- Público variado (crianças a idosos): linguagem simples, contraste alto, sem tempo curto obrigatório para ler.
- Apelido validado com a função de filtro de `packages/shared` antes de salvar.
- Build do APK é sempre local (`expo prebuild` + Gradle). Nunca usar EAS Build/Update.
