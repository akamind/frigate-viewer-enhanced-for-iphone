# O que mudou no iPhone

[English](CHANGES.md) · [Capturas de tela](SCREENSHOTS.md) · [Instalação](../INSTALAR-iPhone.md) · [Voltar](../README.pt-BR.md)

A comparação usa o [código público da SP engineering para iOS de 8 de junho de 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3) e a [versão 1.1.0 deste fork](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/releases/tag/v1.1.0). A versão da App Store e os outros forks podem ter recursos diferentes.

## Vídeo ao vivo e gravações

| Recurso | Código original para iPhone | Enhanced para iPhone 1.1 |
| --- | --- | --- |
| **RTSP** | [Sem suporte a RTSP no iOS](https://github.com/sp-engineering/frigate-viewer/blob/0aa7954f79c700c71a7399606030fce51df851b3/README.md#platforms) | Reprodução nativa pelo VLC sobre TCP. O endereço e a porta do RTSP podem ser diferentes dos da API. O padrão é o servidor do Frigate na porta **8554**. |
| **WebRTC e MSE** | A [prévia ao vivo](https://github.com/sp-engineering/frigate-viewer/blob/0aa7954f79c700c71a7399606030fce51df851b3/views/camera-preview/LivePreview.tsx#L35) atualizava imagens JPEG. | O WebRTC recebe a transmissão do go2rtc. O MSE recebe o vídeo pelo WebSocket do Frigate, inclusive por proxies HTTPS compatíveis. |
| **Escolha da conexão** | Ajustes de atualização das imagens JPEG | Salve Automática, RTSP, WebRTC, MSE ou JPEG por servidor. Toque no nome da conexão no player para mudar só naquela sessão. |
| **Painel** | Miniaturas das câmeras | Opção de preparar até duas transmissões visíveis sem som. O cartão indica a conexão pronta e o app reaproveita o player ao abrir a câmera. |
| **Som e tela cheia** | Prévia JPEG sem som | Ative o som quando houver uma faixa de áudio e oculte os controles em tela cheia. |
| **Imagem sobre imagem (PiP)** | Sem prévia flutuante | Em iPhones compatíveis, acompanhe a câmera sobre outros apps com imagens JPEG em resolução reduzida, sem áudio. Ao voltar, o player principal reabre. |
| **Gravações por horário** | [O clipe exigia o identificador de um evento](https://github.com/sp-engineering/frigate-viewer/blob/0aa7954f79c700c71a7399606030fce51df851b3/views/camera-event-clip/CameraEventClip.tsx#L223). | Abra a última gravação, os últimos 5, 15, 30 ou 60 minutos ou um período de até 24 horas. Baixe um trecho MP4 de até cinco minutos por vez. |

**Ordem das tentativas de conexão**

- Automática com IP local, localhost, nome `.local` ou servidor RTSP personalizado → **RTSP → WebRTC → MSE → JPEG**.
- Automática com outros endereços, como um domínio HTTPS externo → **MSE → WebRTC → JPEG**.
- Ao escolher um modo de vídeo manualmente, o app tenta esse modo e passa direto para **JPEG** em caso de falha.

O RTSP usa a retransmissão do go2rtc sem o login da API do Frigate. Use uma rede confiável ou VPN. O WebRTC exige acesso ao endereço de mídia. O MSE exige WebSockets, codec compatível e iOS 17.1 ou superior.

Para rever um horário sem movimento, o Frigate precisa ter mantido a gravação contínua daquele período. Em buscas de até uma hora, o app verifica quais trechos têm vídeo.

[Configurar a conexão](1.1.md#assistir-ao-vivo) · [Buscar por horário](1.1.md#rever-uma-gravação-pelo-horário) · [Ver os quatro modos ao vivo](SCREENSHOTS.md#4-live-connections--conexões-ao-vivo)

## Da câmera ao evento

| Área | No código original | Neste fork |
| --- | --- | --- |
| Câmeras | O carrossel mostrava o último evento, a prévia e as etiquetas. Uma preferência definia a ação do toque. | Toque no vídeo para abrir **Ao vivo**. Deslize para a direita para ver **Eventos** ou para a esquerda para abrir **Gravações**. O nome abre os eventos. O VoiceOver oferece ações equivalentes. |
| Atalhos | A câmera consultava o último evento durante as atualizações da lista. | O menu de reticências reúne o último evento, consultado sob demanda, e os atalhos por etiqueta. |
| Histórico | Duas rolagens rápidas podiam carregar a mesma página. | Uma página por vez. A lista preserva frações de segundo, elimina IDs repetidos, ordena do mais recente ao mais antigo e para quando a página deixa de avançar. É possível repetir uma consulta que falhou. |
| Filtros | Respostas anteriores podiam chegar depois de uma troca de filtro. | Edite câmera, etiqueta, zona e favoritos antes de tocar em **Aplicar**. A câmera fica fixa ao entrar por ela. Uma nova consulta descarta respostas antigas. |
| Cartão do evento | A duração numérica podia ficar incorreta e a apresentação dependia do tamanho da grade. | Duração calculada em segundos. Por exemplo, 12 segundos aparecem como 0:12. Sem clipe, o toque abre a foto disponível. Use o toque longo ou as reticências para outras ações. Excluir exige confirmação. |

O painel de navegação usa três grupos. Trocar de seção pelo menu substitui a tela principal. Abrir o histórico de uma câmera preserva o caminho de volta. Sete telas compartilham o cabeçalho, com controles maiores, rótulos de acessibilidade e estados de carregamento. Os modos claro, escuro e automático e a escolha de uma a três colunas já existiam.

## Gravações e compartilhamento

- **Vídeo preto com o relógio andando.** A versão original podia iniciar o VLC enquanto o modal ainda abria. No iPhone, o player agora aguarda a apresentação da tela e uma superfície de vídeo com largura e altura positivas. O zoom por pinça foi retirado dos clipes no iOS. Fotos abertas e prévia JPEG mantêm o zoom.
- **Espera sem indicação.** A tela diferencia download, preparação e início da reprodução. O download para após 25 segundos sem progresso. O limite total é de 10 minutos para gravações por horário e 3 minutos para os demais downloads. Apresentação, medição e início do VLC têm limites de 15 segundos por etapa. Uma falha permite fechar a tela ou tentar novamente.
- **Controles.** Os ícones de reproduzir e pausar acompanham o estado do player. Arrastar a barra durante uma pausa mantém o vídeo pausado. É possível reproduzir outra vez ao chegar ao fim.
- **Arquivos.** O player e o compartilhamento usam a mesma rotina de download com um arquivo temporário por tentativa. Ela verifica a resposta HTTP, o tipo, o tamanho e os primeiros oito bytes do MP4 ou JPEG. Isso ajuda a rejeitar páginas de login recebidas como mídia. O player reutiliza o arquivo ao compartilhar. Pela lista é possível cancelar e repetir um download.

O clipe ainda baixa por inteiro antes da reprodução. As verificações iniciais não garantem que o codec seja compatível ou que todos os quadros possam ser decodificados. [Exemplo de falha e recuperação](SCREENSHOTS.md).

## Rede, configurações e suporte

- **Conexão.** As chamadas da API e do login têm limite de 15 segundos por requisição e verificam respostas HTTP. A renovação da sessão já existia na API. Agora, em modo Frigate, pedidos simultâneos ao mesmo servidor compartilham uma tentativa de login. Após um 401, downloads e prévia também podem repetir o pedido uma vez.
- **Primeira abertura.** Sem servidor, o app abre as configurações e evita repetir a apresentação. Os formulários de ajustes e de servidor deixam **Salvar** e **Cancelar** à mão com o teclado aberto. Validam endereço, porta opcional de 1 a 65535, caminho e credenciais conforme o método. O intervalo de atualização aceita ponto ou vírgula.
- **Sistema e armazenamento.** As telas indicam carregamento e falhas, verificam os dados recebidos e permitem atualizar. Com a tela ativa, Sistema agenda a próxima consulta 30 segundos após a anterior.
- **Diagnóstico do app.** Filtre até 160 registros locais por falhas, clipes, vídeo ao vivo ou conexão. Veja qual transmissão iniciou, por que o app mudou de modo, se a conexão foi reaproveitada e até onde a reprodução avançou. O histórico inclui status HTTP, avisos de memória e erros de JavaScript. Compartilhe o filtro escolhido ou apague o histórico após confirmação. Falhas nativas do iOS continuam nos relatórios do sistema.
- **Privacidade.** O diagnóstico local usa códigos predefinidos e métricas, sem URLs, credenciais, nomes de câmeras, IDs de eventos ou imagens. Logs do servidor ficam separados e podem conter dados privados. O iOS dispensa Firebase e Crashlytics. No Android, o relatório manual exclui os perfis de servidor. As credenciais configuradas ficam no AsyncStorage do aplicativo. [Detalhes](../PRIVACY-POLICY.md).
- **Idiomas.** Os controles de vídeo ao vivo, gravações e diagnóstico estão disponíveis em português brasileiro e inglês. Os outros sete idiomas mantêm parte dos textos novos em inglês.

## Trabalho que o app evita

| Operação | Alteração verificável |
| --- | --- |
| Primeira renderização de eventos | De 30 para 4 itens iniciais, com lotes de até 4 e janela de 5 telas. A API continua pedindo até 100 eventos por página. |
| Miniaturas | A atualização pausa quando a tela deixa de estar ativa ou o app vai para segundo plano. O app evita pedidos separados para medir a imagem. |
| Ao vivo | É possível desativar a preparação no painel para poupar dados e bateria. Em modo JPEG, o player pede uma imagem por vez e agenda a próxima 250 ms após o carregamento anterior. |
| Fotos e vídeos | A foto ampliada é buscada sob demanda. A verificação da assinatura do vídeo lê só o início do arquivo em JavaScript. |
| Logs do servidor | A tela consulta o serviço selecionado em vez de carregar Frigate, go2rtc e nginx juntos. Recebe a resposta completa desse serviço e exibe até as últimas 500 linhas. |

Essas mudanças reduzem trabalho repetido. Ainda faltam medições comparáveis de memória, bateria e tempo de abertura.

## Compatibilidade e testes

O iOS usa uma única cena do UIKit e conecta a janela antes de iniciar o React Native Navigation. A mudança trata o encerramento na abertura observado no simulador com iOS 27.3. O projeto traz um identificador de exemplo, dependências fixadas, ícones organizados, instruções e um script para preparar o Xcode. O alvo mínimo é iOS 15. A compilação Release inclui o JavaScript.

O projeto nativo Android permaneceu intacto. Parte das mudanças é compartilhada em React Native e ainda precisa de validação no Android. Na versão 1.1, passaram os 137 testes Jest e a verificação de tipos. A compilação Release funcionou para simulador e iPhone físico. Os testes no simulador usaram mídia sintética para verificar RTSP, WebRTC, MSE, retorno ao JPEG, reaproveitamento da conexão e reprodução por horário. O PiP abriu em um iPhone físico. [Detalhes dos testes](../INSTALAR-iPhone.md#testes-da-versão-11).

## Contribuições

Quatro propostas independentes foram enviadas ao repositório original. A revisão e a publicação de mudanças no app da loja cabem ao mantenedor.

- [#49 · Inicialização do vídeo e controles de reprodução](https://github.com/sp-engineering/frigate-viewer/pull/49)
- [#50 · Paginação e descarte de resultados antigos](https://github.com/sp-engineering/frigate-viewer/pull/50)
- [#51 · Inicialização do iOS com UIScene](https://github.com/sp-engineering/frigate-viewer/pull/51)
- [#52 · Pausa das prévias fora de tela](https://github.com/sp-engineering/frigate-viewer/pull/52)

[Comparar o código](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/compare/0aa7954f79c700c71a7399606030fce51df851b3...v1.1.0) · [Guia do diagnóstico](../DIAGNOSTICO.md)
