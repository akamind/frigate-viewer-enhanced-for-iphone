# Frigate Viewer Enhanced for iPhone

[English](README.md) · [Telas do app](docs/SCREENSHOTS.md) · [Novidades da 1.1](docs/1.1.md#português) · [Comparação com o original](docs/MELHORIAS.md) · [Instalar no iPhone](INSTALAR-iPhone.md) · [Diagnóstico](DIAGNOSTICO.md) · [Privacidade](PRIVACY-POLICY.md)

Acompanhe as câmeras do seu [Frigate NVR](https://frigate.video/) ao vivo e reveja gravações pelo horário, mesmo sem um evento. Este fork independente do [Viewer for Frigate](https://github.com/sp-engineering/frigate-viewer) aparece no iPhone como **Frigate Local**.

| Câmeras | Escolher período | Escolher trecho | Ao vivo |
| :---: | :---: | :---: | :---: |
| [![Cartão da câmera e guia de gestos](docs/screenshots/cameras.png)](docs/screenshots/cameras.png) | [![Atalhos e escolha de datas](docs/screenshots/period.png)](docs/screenshots/period.png) | [![Trechos de cinco minutos](docs/screenshots/parts.png)](docs/screenshots/parts.png) | [![RTSP com botões de som e PiP](docs/screenshots/live.png)](docs/screenshots/live.png) |

*Capturas do simulador com imagens e eventos de teste.* [Ver a galeria completa](docs/SCREENSHOTS.md).

## Como usar

1. No Mac, [baixe e extraia o código](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/archive/refs/heads/enhanced.zip). Na pasta do projeto, execute `zsh ./Preparar-iPhone.command` e siga o [guia de instalação e assinatura](INSTALAR-iPhone.md). Você precisa do Xcode e de um iPhone com iOS 15 ou superior.
2. Abra **Frigate Local**, adicione o servidor em **Configurações** e salve. A instalação da App Store continua separada.
3. Toque no vídeo para abrir **Ao vivo**. Deslize sobre a imagem **para a direita →** para ver **Eventos** ou **para a esquerda ←** para abrir **Gravações**. Tocar no nome também abre os eventos.
4. Em **Gravações**, toque em **Última gravação disponível**, use os atalhos de 5, 15, 30 ou 60 minutos ou escolha até 24 horas. Cada trecho tem até cinco minutos. Períodos sem movimento exigem gravação contínua mantida pelo Frigate.
5. Em **Ao vivo**, escolha RTSP, WebRTC, MSE ou JPEG. O painel prepara até duas câmeras visíveis para aproveitar a conexão ao abrir o vídeo. Use os controles de som e tela cheia ou toque em **PiP** para abrir uma prévia flutuante sem áudio em aparelhos compatíveis. [Veja o passo a passo](docs/1.1.md#português).
6. Se um clipe falhar, toque em **Tentar novamente**. Depois, confira a sequência em **☰ → Diagnóstico do app → Clipes**.

## O que mudou no repositório

A referência é o [código original de 8 de junho de 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3). [Veja a comparação completa](docs/MELHORIAS.md).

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
