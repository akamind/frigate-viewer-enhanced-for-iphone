# O que mudou no iPhone

[English](CHANGES.md) · [Capturas de tela](SCREENSHOTS.md) · [Instalação](../INSTALAR-iPhone.md) · [Voltar](../README.pt-BR.md)

A [versão 1.1](1.1.md#português) acrescenta gravações por horário, RTSP, WebRTC, MSE, áudio, tela cheia e PiP. A comparação abaixo documenta a versão 1.0.

A comparação usa o [código público de SP engineering de 8 de junho de 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3) e a [versão 1.0.0 deste fork](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/releases/tag/v1.0.0). A versão da App Store e os outros forks podem ter mudanças próprias.

## Da câmera ao evento

| Área | No código original | Neste fork |
| --- | --- | --- |
| Câmeras | Um carrossel com gestos podia interferir no toque. | Cartões 16:9. O toque na imagem ou no nome abre o histórico por padrão. **Eventos** e **Ao vivo** ficam separados. A preferência por abrir a prévia continua disponível. |
| Atalhos | A câmera consultava o último evento durante as atualizações da lista. | O menu de reticências reúne o último evento, consultado sob demanda, e os atalhos por etiqueta. |
| Histórico | Duas rolagens rápidas podiam carregar a mesma página. | Uma página por vez. A lista preserva frações de segundo, elimina IDs repetidos, ordena do mais recente ao mais antigo e para quando a página deixa de avançar. É possível repetir uma consulta que falhou. |
| Filtros | Respostas anteriores podiam chegar depois de uma troca de filtro. | Edite câmera, etiqueta, zona e favoritos antes de tocar em **Aplicar**. A câmera fica fixa ao entrar por ela. Uma nova consulta descarta respostas antigas. |
| Cartão do evento | A duração numérica podia ficar incorreta e a apresentação dependia do tamanho da grade. | Duração calculada em segundos. Por exemplo, 12 segundos aparecem como 0:12. Sem clipe, o toque abre a foto disponível. Use o toque longo ou as reticências para outras ações. Excluir exige confirmação. |

O painel de navegação usa três grupos. Trocar de seção pelo menu substitui a tela principal. Abrir o histórico de uma câmera preserva o caminho de volta. Sete telas compartilham o cabeçalho, com controles maiores, rótulos de acessibilidade e estados de carregamento. Os modos claro, escuro e automático e a escolha de uma a três colunas já existiam.

## Gravações e compartilhamento

- **Vídeo preto com o relógio andando.** A versão original podia iniciar o VLC enquanto o modal ainda abria. No iPhone, o player agora aguarda a apresentação da tela e uma superfície de vídeo com largura e altura positivas. O zoom por pinça foi retirado dos clipes no iOS. Fotos abertas e prévia ao vivo mantêm o zoom.
- **Espera sem indicação.** A tela diferencia download, preparação e início da reprodução. O download para após 25 segundos sem progresso ou 3 minutos no total. Apresentação, medição e início do VLC têm limites de 15 segundos por etapa. Uma falha permite fechar a tela ou tentar novamente.
- **Controles.** Os ícones de reproduzir e pausar acompanham o estado do player. Arrastar a barra durante uma pausa mantém o vídeo pausado. É possível reproduzir outra vez ao chegar ao fim.
- **Arquivos.** O player e o compartilhamento usam a mesma rotina de download com um arquivo temporário por tentativa. Ela verifica a resposta HTTP, o tipo, o tamanho e os primeiros oito bytes do MP4 ou JPEG. Isso ajuda a rejeitar páginas de login recebidas como mídia. O player reutiliza o arquivo ao compartilhar. Pela lista é possível cancelar e repetir um download.

O clipe ainda baixa por inteiro antes da reprodução. As verificações iniciais não garantem que o codec seja compatível ou que todos os quadros possam ser decodificados. [Exemplo de falha e recuperação](SCREENSHOTS.md).

## Rede, configurações e suporte

- **Conexão.** As chamadas da API e do login têm limite de 15 segundos por requisição e verificam respostas HTTP. A renovação da sessão já existia na API. Agora, em modo Frigate, pedidos simultâneos ao mesmo servidor compartilham uma tentativa de login. Após um 401, downloads e prévia também podem repetir o pedido uma vez.
- **Primeira abertura.** Sem servidor, o app abre as configurações e evita repetir a apresentação. Os formulários de ajustes e de servidor deixam **Salvar** e **Cancelar** à mão com o teclado aberto. Validam endereço, porta opcional de 1 a 65535, caminho e credenciais conforme o método. O intervalo de atualização aceita ponto ou vírgula.
- **Sistema e armazenamento.** As telas indicam carregamento e falhas, verificam os dados recebidos e permitem atualizar. Com a tela ativa, Sistema agenda a próxima consulta 30 segundos após a anterior.
- **Diagnóstico do app.** Até 160 registros locais com filtros de falhas, clipes e conexão. Inclui etapas do VLC, status HTTP, tamanho, tempo, avisos de memória e erros globais de JavaScript. O compartilhamento envia o filtro escolhido pelo painel do sistema. A lixeira limpa o histórico inteiro após confirmação. Falhas nativas do iOS continuam nos relatórios do sistema.
- **Privacidade.** O diagnóstico local usa códigos predefinidos e métricas, sem URLs, credenciais, nomes de câmeras, IDs de eventos ou imagens. Logs do servidor ficam separados e podem conter dados privados. O iOS dispensa Firebase e Crashlytics. No Android, o relatório manual exclui os perfis de servidor. As credenciais configuradas ficam no AsyncStorage do aplicativo. [Detalhes](../PRIVACY-POLICY.md).
- **Idiomas.** Português e inglês ganharam 61 chaves cada. O português também recebeu revisões de texto. Os outros sete idiomas mantêm parte dos textos novos em inglês.

## Trabalho que o app evita

| Operação | Alteração verificável |
| --- | --- |
| Primeira renderização de eventos | De 30 para 4 itens iniciais, com lotes de até 4 e janela de 5 telas. A API continua pedindo até 100 eventos por página. |
| Miniaturas | A atualização pausa quando a tela deixa de estar ativa ou o app vai para segundo plano. O app evita pedidos separados para medir a imagem. |
| Ao vivo | Um JPEG por vez. O próximo pedido é agendado 250 ms após o carregamento anterior. A taxa real depende da rede e do servidor. A prévia não usa RTSP. |
| Fotos e vídeos | A foto ampliada é buscada sob demanda. A verificação da assinatura do vídeo lê só o início do arquivo em JavaScript. |
| Logs do servidor | A tela consulta o serviço selecionado em vez de carregar Frigate, go2rtc e nginx juntos. Recebe a resposta completa desse serviço e exibe até as últimas 500 linhas. |

Essas mudanças reduzem trabalho repetido. Ainda faltam medições comparáveis de memória, bateria e tempo de abertura.

## Compatibilidade e testes

O iOS usa uma única cena do UIKit e conecta a janela antes de iniciar o React Native Navigation. A mudança trata o encerramento na abertura observado no simulador com iOS 27.3. O projeto traz um identificador de exemplo, dependências fixadas, ícones organizados, instruções e um script para preparar o Xcode. O alvo mínimo é iOS 15. A compilação Release inclui o JavaScript.

O projeto nativo Android permaneceu intacto. Parte das mudanças é compartilhada em React Native e ainda precisa de validação no Android. Na versão para iPhone, passaram 44 testes Jest, a verificação de tipos e a compilação Release para simulador. A instalação limpa abriu na tela de configuração. Nos testes de interface com dados sintéticos, um HTTP 503 foi seguido por nova tentativa, HTTP 200 e reprodução. A versão de desenvolvimento também funcionou em iPhone físico.

## Contribuições

Quatro propostas independentes foram enviadas ao repositório original. A revisão e a publicação de mudanças no app da loja cabem ao mantenedor.

- [#49 · Inicialização do vídeo e controles de reprodução](https://github.com/sp-engineering/frigate-viewer/pull/49)
- [#50 · Paginação e descarte de resultados antigos](https://github.com/sp-engineering/frigate-viewer/pull/50)
- [#51 · Inicialização do iOS com UIScene](https://github.com/sp-engineering/frigate-viewer/pull/51)
- [#52 · Pausa das prévias fora de tela](https://github.com/sp-engineering/frigate-viewer/pull/52)

[Comparar o código](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/compare/0aa7954f79c700c71a7399606030fce51df851b3...v1.0.0) · [Guia do diagnóstico](../DIAGNOSTICO.md)
