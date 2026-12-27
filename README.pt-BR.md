# Frigate Viewer Enhanced

[English](README.md) · [Instalar no iPhone](INSTALAR-iPhone.md) · [Diagnóstico](DIAGNOSTICO.md) · [Privacidade](PRIVACY-POLICY.md)

Toque em uma câmera para ver o histórico, reproduza o clipe de um evento ou abra a prévia ao vivo do seu [Frigate NVR](https://frigate.video/). Este fork independente do [Viewer for Frigate](https://github.com/sp-engineering/frigate-viewer) aparece no iPhone como **Frigate Local**.

| Câmeras | Histórico | Reprodução | Diagnóstico |
| :---: | :---: | :---: | :---: |
| ![Cartões com atalhos de eventos e prévia ao vivo](docs/screenshots/cameras.png) | ![Eventos da câmera com duração dos clipes](docs/screenshots/events.png) | ![Vídeo pausado após uma nova tentativa](docs/screenshots/playback.png) | ![Falha de download e recuperação](docs/screenshots/diagnostics.png) |

*Capturas do simulador com nomes, eventos e imagens de teste.*

## Como usar

1. No Mac, [baixe e extraia o código](https://github.com/akamind/frigate-viewer-enhanced/archive/refs/heads/enhanced.zip). Na pasta do projeto, execute `zsh ./Preparar-iPhone.command` e siga o [guia de instalação e assinatura](INSTALAR-iPhone.md). Você precisa do Xcode e de um iPhone com iOS 15 ou superior.
2. Abra **Frigate Local**, adicione o servidor em **Configurações** e salve. A instalação da App Store continua separada.
3. Toque na imagem ou no nome da câmera para abrir os eventos. Os atalhos **Eventos** e **Ao vivo** continuam disponíveis mesmo se mudar a ação padrão.
4. Se um clipe falhar, toque em **Tentar novamente**. Depois, confira a sequência em **☰ → Diagnóstico do app → Clipes**.

## O que mudou

- A lista descarta eventos repetidos e respostas antigas quando você altera os filtros.
- O player espera a tela estar pronta e oferece [uma nova tentativa](docs/screenshots/failure.png) se o download ou o início da reprodução falhar.
- As miniaturas pausam quando a lista fica coberta ou o app vai para segundo plano. A lista de eventos monta menos itens ao abrir.
- O diagnóstico local guarda até 160 registros. Você escolhe o filtro e decide se quer compartilhar.

## Privacidade e limites

As configurações do servidor, inclusive as credenciais informadas, ficam no armazenamento local do app via AsyncStorage. O diagnóstico usa códigos predefinidos e métricas numéricas. Mantenha em sigilo os dados de conexão, imagens, logs do servidor e arquivos de assinatura.

Esta versão prioriza o iPhone. A prévia ao vivo no iOS usa imagens atualizadas em sequência. O zoom por pinça está disponível nas fotos. As mudanças no Android ainda precisam de testes em aparelho. O ganho de desempenho não foi medido.

Baseado no [código público da SP engineering de 8 de junho de 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3). A versão da App Store pode ter outros recursos. O projeto é independente da SP engineering e do Frigate NVR. A tela de autoria do aplicativo dá crédito ao desenvolvedor original. [Registre problemas deste fork aqui no GitHub](https://github.com/akamind/frigate-viewer-enhanced/issues).

[GPL-3.0](LICENSE) · [Histórico de mudanças](CHANGELOG.md) · [Como contribuir](CONTRIBUTING.md)
