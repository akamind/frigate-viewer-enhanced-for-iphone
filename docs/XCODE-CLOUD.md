# FrigateViewer no Xcode Cloud

O fluxo de iPhone usa o workspace `ios/FrigateViewer.xcworkspace` e o esquema compartilhado `FrigateViewer`. O identificador para atualizar este app é `net.akamind.frigatelocal`. Quem mantiver outro app deve usar o identificador e a equipe do próprio app.

## Ativação no Mac

1. Abra um clone Git da branch `ios/xcode-cloud` com o Xcode completo e a conta de desenvolvedor conectada. Na raiz, com Node, npm, Ruby e Bundler disponíveis, prepare a equipe local e o workspace.

   ```bash
   TEAM_ID=SEU_TEAM_ID bash ios/ci_scripts/ci_post_clone.sh
   open -a Xcode ios/FrigateViewer.xcworkspace
   ```

2. No **Report navigator** (⌘9), escolha **Cloud → Get Started**. Selecione o produto FrigateViewer e confira a equipe e o identificador. Use a ficha existente do app.
3. Em **Edit Workflow**, escolha a branch `ios/xcode-cloud`. Para validar a configuração, comece com uma ação **Build** para iOS. Desative ações e gatilhos automáticos sugeridos para outras branches ou pull requests. Os testes Jest e a checagem do TypeScript já rodam na preparação.
4. Em **Grant Access**, conecte o GitHub e autorize apenas o repositório deste app. Selecione `ios/xcode-cloud` e inicie o primeiro Build. Acompanhe os logs no Xcode ou no App Store Connect.

## Envio ao TestFlight interno

1. No App Store Connect, abra o app e selecione **Xcode Cloud → Settings → Build Number**. Em **Next Build Number**, defina o primeiro número livre maior que os já usados. Para a versão 1.1.0, o build 2 já foi enviado. Use no mínimo 3 e preserve um número maior se o contador já avançou.
2. Em **Workflows**, edite o fluxo. Troque **Build** por **Archive** para iOS e selecione o esquema FrigateViewer. Em **Deployment Preparation** selecione **TestFlight (Internal Testing Only)**.
3. Adicione **Post-Actions → TestFlight Internal Testing** e selecione somente o grupo interno autorizado. Salve e inicie uma execução manual na branch de distribuição.
4. Confira a versão e o grupo na aba TestFlight. O `Info.plist` mantém `ITSAppUsesNonExemptEncryption` como `false`, conforme a declaração do build interno 1.1.0 (2). Revise a declaração antes de alterar o uso de criptografia, as bibliotecas ou o escopo de distribuição.

## Manutenção

- A Apple gerencia a assinatura do Xcode Cloud. Apenas no Mac, o script grava a equipe de `TEAM_ID` em `ios/Signing.local.xcconfig`, ignorado pelo Git. Mantenha chaves, perfis e configurações pessoais fora do repositório.
- O pós-clone usa o Node 22.24.0 oficial com verificação SHA-256 por arquitetura e o Ruby 3.3 do Homebrew no ambiente temporário da Apple. Usa os arquivos de dependências do npm, do Bundler e do CocoaPods. Em caso de divergência, revise as alterações no Mac e atualize os locks na mesma alteração de código.
- O pós-build confere recursos e frameworks do archive. Os símbolos do Hermes vêm do artefato oficial de Release. O script confere a integridade e os identificadores arm64 antes de copiar. Ao atualizar o React Native, revise a versão, o SHA-256 e o UUID em `ios/ci_scripts/hermes-symbols.sh`. Uma falha nessa etapa gera um aviso de diagnóstico.
- O TestFlight usa o número atribuído pelo Xcode Cloud. Confira o contador antes de alternar entre envios locais e na nuvem.

[Primeira configuração](https://developer.apple.com/documentation/xcode/configuring-your-first-xcode-cloud-workflow) · [Número do próximo build](https://developer.apple.com/documentation/xcode/setting-the-next-build-number-for-xcode-cloud-builds) · [Distribuição para testes](https://developer.apple.com/documentation/xcode/distributing-your-xcode-cloud-builds-through-testflight)
