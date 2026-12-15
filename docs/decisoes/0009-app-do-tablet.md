# 0009 — App do tablet: versão do Expo, modo quiosque e PIN

**Status:** Aceita · **Data:** 2026-12-15

## Contexto

Antes de começar o app do tablet (Fase 2) faltava escolher a versão do Expo, o jeito de prender o app na tela e como proteger a saída.

## Decisão

- **Expo SDK 58** (React Native 0.89), a versão estável em dezembro de 2026. O SDK 59 ainda estava em teste. Telemetria do Expo desligada (`EXPO_NO_TELEMETRY=1`).
- **APK gerado localmente** com o Android Studio e o Java que vem com ele (JBR), instalados no disco `D:` nesta máquina.
- **Modo quiosque pela fixação de tela do Android** (screen pinning), sem transformar o tablet em "dono do dispositivo" (Device Owner). Não exige resetar os tablets nem configuração por cabo, e é fácil de desfazer se for preciso trocar algo.
- **PIN para sair do quiosque**, definido na tela de registro de cada tablet e guardado só como hash no próprio aparelho. A saída é por um gesto escondido seguido do PIN; o app então libera a fixação.
- **HTTP sem criptografia liberado no app** só enquanto a Prodest não tiver HTTPS. Ao ter certificado, desligar.

## Consequências

- A fixação de tela é mais fraca que o Device Owner: o Android mostra um aviso ao fixar e permite sair com um gesto de sistema. Para fechar isso, cada tablet precisa ter **senha de bloqueio de tela** e a opção "pedir senha antes de liberar" ligada; sem isso, qualquer pessoa sai do app.
- Trocar o PIN de um tablet exige ir até ele (não há troca remota).
- Se um dia a fixação se mostrar insuficiente, dá para migrar para Device Owner sem mudar o app, só a preparação dos tablets.
