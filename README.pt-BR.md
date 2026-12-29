# Frigate Viewer Enhanced for iPhone

[English](README.md) · [Telas do app](docs/SCREENSHOTS.md) · [Novidades da 1.1](docs/1.1.md#português) · [Comparação com o original](docs/MELHORIAS.md) · [Instalar no iPhone](INSTALAR-iPhone.md) · [Diagnóstico](DIAGNOSTICO.md) · [Privacidade](PRIVACY-POLICY.md)

Acompanhe as câmeras do seu [Frigate NVR](https://frigate.video/) no iPhone com **RTSP sobre TCP, WebRTC ou MSE**. Ouça o áudio ao vivo, mantenha uma prévia flutuante com **PiP** ou procure gravações pelo horário, mesmo sem um evento. Este fork independente do [Viewer for Frigate](https://github.com/sp-engineering/frigate-viewer) aparece como **Frigate Local**.

| Câmeras | Escolher período | Escolher trecho | RTSP ao vivo |
| :---: | :---: | :---: | :---: |
| [![Cartão da câmera e guia de gestos](docs/screenshots/cameras.png)](docs/screenshots/cameras.png) | [![Atalhos e escolha de datas](docs/screenshots/period.png)](docs/screenshots/period.png) | [![Trechos de cinco minutos](docs/screenshots/parts.png)](docs/screenshots/parts.png) | [![RTSP com botões de som e PiP](docs/screenshots/live.png)](docs/screenshots/live.png) |

*Capturas do simulador com imagens e eventos de teste.* [Ver a galeria completa](docs/SCREENSHOTS.md).

## O que o fork acrescenta no iPhone

O [projeto original para iOS](https://github.com/sp-engineering/frigate-viewer/blob/0aa7954f79c700c71a7399606030fce51df851b3/README.md#platforms) usava imagens JPEG atualizadas para mostrar a câmera ao vivo. A versão 1.1 mantém essa opção e acrescenta três formas de transmitir vídeo com som quando a câmera oferece áudio.

| Modo ao vivo | Quando usar |
| --- | --- |
| [**RTSP**](docs/screenshots/live.png) | O iPhone alcança a retransmissão do go2rtc pela rede local ou VPN. Você pode configurar um servidor RTSP separado e mudar a porta TCP. O padrão é **8554**. |
| [**WebRTC**](docs/screenshots/webrtc.png) | O iPhone consegue acessar o endereço de mídia anunciado pelo go2rtc. |
| [**MSE**](docs/screenshots/mse.png) | Você acessa o Frigate por domínio HTTPS, proxy ou túnel com suporte a WebSockets. Exige iOS 17.1 ou superior e codec compatível. |
| [**JPEG**](docs/screenshots/jpeg.png) | Você quer imagens atualizadas sem som. O app também volta a esse modo se as tentativas de vídeo falharem. |

A conexão **Automática** tenta RTSP primeiro com IP local, nome `.local` ou servidor RTSP personalizado. Nos demais domínios, começa pelo MSE. Salve a preferência em **Configurações → Servidor → Ao vivo → Conexão** ou toque no nome da conexão em **Ao vivo** para mudar só naquela sessão.

O painel pode preparar **até duas câmeras visíveis** sem som. O nome da conexão aparece no cartão quando o vídeo está pronto. Toque no vídeo para aproveitar a conexão ou desative **Preparar vídeo no painel** para economizar dados e bateria.

[Comparar o original com a versão 1.1](docs/MELHORIAS.md) · [Ordem das tentativas e configuração](docs/1.1.md#assistir-ao-vivo)

## Como usar

1. No Mac, [baixe e extraia o código](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/archive/refs/heads/ios/xcode-cloud.zip). Na pasta do projeto, execute `zsh ./Preparar-iPhone.command` e siga o [guia de instalação e assinatura](INSTALAR-iPhone.md). Você precisa do Xcode e de um iPhone com iOS 15 ou superior.
2. Abra **Frigate Local**, adicione o servidor em **Configurações** e salve. A instalação da App Store continua separada.
3. Toque no vídeo para abrir **Ao vivo**. Deslize sobre a imagem **para a direita →** para ver **Eventos** ou **para a esquerda ←** para abrir **Gravações**. Tocar no nome também abre os eventos.
4. Em **Gravações**, toque em **Última gravação disponível**, use os atalhos de 5, 15, 30 ou 60 minutos ou escolha até 24 horas. Cada trecho tem até cinco minutos. Períodos sem movimento exigem gravação contínua mantida pelo Frigate.
5. Em **Ao vivo**, ative o som, use a tela cheia ou toque em **PiP** para abrir uma janela flutuante em iPhones compatíveis. A janela usa imagens JPEG atualizadas, sem som. [Veja o passo a passo](docs/1.1.md#português).
6. Se um clipe falhar, toque em **Tentar novamente**. Depois, confira a sequência em **☰ → Diagnóstico do app → Clipes**.

## Outras melhorias em relação ao original

- A lista descarta eventos repetidos e respostas antigas quando você altera os filtros.
- O player espera a tela estar pronta e oferece [uma nova tentativa](docs/screenshots/failure.png) se o download ou o início da reprodução falhar.
- As miniaturas pausam quando a tela deixa de estar ativa ou o app vai para segundo plano. A lista começa renderizando 4 itens em vez de 30. A API continua trazendo até 100 eventos por página.
- O diagnóstico local guarda até 160 registros. Você escolhe o filtro e decide se quer compartilhar.
- A nova inicialização do iOS com UIScene corrige o encerramento observado ao abrir o app no simulador com iOS 27.3.
- O formulário valida os dados do servidor e a tela de logs consulta apenas o serviço selecionado, exibindo até 500 linhas.

[Correções propostas ao autor](docs/MELHORIAS.md#contribuições)

## Privacidade e limites

As configurações do servidor, inclusive as credenciais informadas, ficam no armazenamento local do app via AsyncStorage. O diagnóstico usa códigos predefinidos e métricas numéricas. Mantenha em sigilo os dados de conexão, imagens, logs do servidor e arquivos de assinatura.

Esta versão prioriza o iPhone. O projeto nativo Android permaneceu intacto. O código compartilhado em React Native também afeta o Android e ainda precisa de testes nessa plataforma. O ganho de desempenho não foi medido.

Baseado no [código público da SP engineering de 8 de junho de 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3). A versão da App Store pode ter outros recursos. O projeto é independente da SP engineering e do Frigate NVR. A tela [Autor](docs/screenshots/author.png) dá crédito ao mantenedor do fork e ao desenvolvedor original. [Registre problemas deste fork aqui no GitHub](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/issues).

[GPL-3.0](LICENSE) · [Histórico de mudanças](CHANGELOG.md) · [Como contribuir](CONTRIBUTING.md)
