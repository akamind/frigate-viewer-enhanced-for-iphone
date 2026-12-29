# Frigate Local para iPhone

Esta versão do **Frigate Viewer Enhanced for iPhone** aparece no iPhone como **Frigate Local**. A base é o [código público de 8 de junho de 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3). Recursos de versões posteriores da App Store podem faltar. Configure seu servidor no primeiro uso.

Para distribuir pelo TestFlight, veja [Xcode Cloud](docs/XCODE-CLOUD.md).

## Instalar

1. Se esta for uma nova cópia ou o Xcode estiver ausente, abra **Preparar-iPhone.command** pelo Finder. Se necessário, ele abre o [Xcode na App Store](https://apps.apple.com/br/app/xcode/id497799835). Clique em **Obter** e **Instalar** e volte ao Terminal quando o download terminar.
2. Abra o Xcode e conclua a configuração inicial com suporte ao iOS. Adicione sua conta Apple em **Xcode → Settings → Apple Accounts**. Siga as instruções do Terminal. O script usa Node.js 18 ou superior, npm, Ruby e Bundler, instala as dependências e abre o projeto. Se o Finder bloquear a execução, abra o Terminal na pasta do projeto e rode `zsh ./Preparar-iPhone.command`.
3. Com as dependências prontas, abra diretamente `ios/FrigateViewer.xcworkspace`. No Xcode, selecione o projeto azul **FrigateViewer**, o target **FrigateViewer** e **Signing & Capabilities**. Ative **Automatically manage signing** e escolha seu **Team**. Para atualizações, mantenha o identificador e a equipe originais. Para uma cópia independente, use um identificador da sua equipe. Mantenha suas configurações de assinatura fora dos commits.
4. Conecte seu iPhone com iOS 15 ou superior. Confirme a confiança no Mac caso o iPhone pergunte. Em **Ajustes → Privacidade e Segurança → Modo de Desenvolvedor**, ative o modo, reinicie e confirme no iPhone. Selecione o aparelho no Xcode e pressione **⌘R**. O esquema compartilhado usa **Release** com o JavaScript dentro do aplicativo.
5. Abra **Frigate Local**, permita o acesso à rede local se for usar o servidor pela rede interna e configure a conexão. O app da loja permanece como estava.

### Assinatura de desenvolvimento

- Se o Xcode exibir `PLA Update available`, revise os [termos da sua conta](https://developer.apple.com/account/).
- Se a chave privada estiver ausente, abra **Xcode → Settings → Apple Accounts → seu time → Manage Certificates**. Use **+ → Apple Development** para criar uma identidade disponível ou importe uma cópia de segurança da sua identidade de desenvolvimento diretamente no Mac. [Revogar um certificado invalida os perfis associados](https://developer.apple.com/help/account/certificates/revoke-a-certificate/).
- Se houver uma chave privada e o macOS não validar a identidade, confira o emissor no Acesso às Chaves. Para uma identidade emitida pelo **Worldwide Developer Relations G3**, verifique se o intermediário correspondente está presente. Se faltar, obtenha o G3 na [página de certificados da Apple](https://www.apple.com/certificateauthority/) e mantenha a confiança padrão do sistema.
- Para renovar uma instalação, abra o mesmo workspace, mantenha o identificador e o time originais e execute no iPhone com **⌘R**. A validade depende do perfil gerado pelo Xcode.

## Uso e diagnóstico

Ao atualizar este app, mantenha o mesmo identificador e o mesmo time. Instale sobre a versão anterior para preservar as configurações. Para a primeira instalação deste fork, use **Configurações → Servidor → Adicionar servidor**, salve os dados e toque em **Salvar** nas configurações.

Toque no vídeo para abrir **Ao vivo**. Deslize sobre a imagem para a direita para entrar em **Eventos** e para a esquerda para entrar em **Gravações**. O nome da câmera abre os eventos. O menu de reticências mostra o último evento e os atalhos por etiqueta. Os filtros entram em vigor ao tocar em **Aplicar**.

Na atualização da 1.0 para a 1.1, recompile o projeto no Xcode para incluir os componentes nativos. Em **Gravações**, escolha um atalho ou informe o início e o fim. Em **Ao vivo**, o botão **PiP** abre uma prévia sem áudio em aparelhos compatíveis. [Ver os controles e como configurar o vídeo](docs/1.1.md#português).

Se houver problemas, entre em **☰ → Diagnóstico do app**. O [guia de diagnóstico](DIAGNOSTICO.md) descreve o registro local, os limites de tempo e o significado dos códigos. Os logs do servidor estão em uma tela separada.

## O que conferir no iPhone

- Abra o mesmo clipe que ficava preto, inclusive com rotação automática. Confira imagem, áudio e avanço do tempo. Toque para pausar e retomar. Arraste a barra com o vídeo pausado e confira se continua pausado. Reproduza de novo após o fim.
- Feche um clipe durante o download e abra outro. Experimente compartilhar o arquivo. Teste também um evento sem clipe e uma falha de conexão. Deve ser possível fechar o player e tentar novamente.
- Role rapidamente uma câmera com mais de 200 eventos. Confira a sequência de datas e miniaturas. Troque filtros enquanto a rede estiver lenta e puxe para atualizar. Em exibição numérica, um evento de 12 segundos deve mostrar 0:12.
- Nos clipes, o gesto de pinça foi retirado no iOS para evitar transformações sobre a superfície do VLC. O zoom de imagens foi preservado.

## Testes da versão 1.1

Passaram os 137 testes Jest e a verificação de tipos. O simulador reproduziu vídeos de teste em RTSP, WebRTC e MSE, aproveitou a conexão do painel em cada um dos três modos, alternou para JPEG e abriu um MP4 pelo período escolhido sem depender de evento. Também exibiu o aviso para um período vazio. O PiP abriu em um iPhone físico. No simulador sem suporte, o app exibiu o aviso e retomou o vídeo.

## Testes da versão 1.0

Os 44 testes Jest e a verificação de tipos com TypeScript passaram. O CocoaPods instalou 62 dependências. Os testes cobrem a apresentação da tela de carregamento antes da reprodução, o tamanho da janela do VLC, tentativas após falha e mudanças de filtro durante a paginação.

Na primeira execução com o SDK do iOS 27.3, o UIKit encerrou o app com `NoSceneLifecycleAdoption`. O app agora configura uma única [cena do UIKit](https://developer.apple.com/documentation/uikit/uiscene) e vincula a janela a ela antes de iniciar o React Native Navigation. Ao reconectar a cena, o app reutiliza a janela e a navegação existentes.

No simulador de iPhone 18 Pro com iOS 27.3, dois testes de interface com XCTest usaram um servidor local de teste e uma cópia instrumentada do app. O primeiro abriu a câmera, selecionou o evento, reproduziu um MP4 H.264 de 24 segundos, voltou e abriu o diagnóstico. O segundo abriu Configurações, Ao vivo e Filtros, simulou um erro HTTP 503 ao baixar o clipe, tocou em Tentar novamente e confirmou reprodução, pausa, retomada e registro da falha. As miniaturas deixaram de ser atualizadas enquanto a tela de eventos estava aberta.

A versão Release para iPhone foi assinada e instalada sobre a versão anterior. A versão instalada não inclui o servidor nem o clipe de teste. Para confirmar a reprodução de um clipe específico, consulte o diagnóstico após abri-lo no aparelho.

Este fork desativa o Firebase Crashlytics no iOS porque o repositório público não contém a configuração do serviço. O botão de relatório e o controle de envio ficam ocultos. Uma correção separada exclui perfis de servidores dos atributos dos relatórios para plataformas que ainda usam o serviço.
