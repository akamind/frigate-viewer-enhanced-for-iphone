# Diagnóstico do Frigate Local

## Localizar uma falha

1. Na tela **Câmeras**, deslize para a direita sobre o vídeo para abrir os eventos. Deslize para a esquerda para buscar gravações por horário. O toque no vídeo abre **Ao vivo**.
2. Toque em **Reproduzir**. Se surgir uma mensagem de falha, tente novamente uma vez. Confira se o erro aparece durante o download ou depois dele.
3. Feche o player no **X**. Volte para **Câmeras** e abra **☰ → Diagnóstico do app**. **Clipes** mostra eventos e gravações por horário, **Ao vivo** mostra as conexões e o PiP, **Falhas** inclui alertas e erros, e **Conexão** reúne pedidos da API e autenticação.
4. As entradas mais recentes aparecem primeiro. O botão de compartilhar abre o painel do sistema com as entradas do filtro atual em ordem cronológica. Para investigar uma falha de sessão, prefira **Tudo**. O ícone da lixeira apaga o histórico inteiro após confirmação.

## Interpretar o registro

| Código ou campo | O que indica |
|---|---|
| `cameras.tap.events` | O app recebeu o toque para abrir a lista. |
| `api.events.GET.http`, `events.loaded` | Resposta do servidor e quantidade de eventos da primeira página. |
| `recording.latest`, `recording.no_archive` | A consulta encontrou uma gravação recente ou não encontrou trechos disponíveis. |
| `recording.segments`, `recording.check_failed` | O campo `count` indica o número de segmentos retornados. Falha na consulta ainda permite o download direto. |
| `live.mse.retry` | Uma nova tentativa de MSE após uma falha entre a negociação e a primeira imagem. |
| `recording.open`, `recording.empty` | Foi solicitado um trecho pelo horário. Respostas 400 e 404 aparecem como período vazio. Confira o horário, a retenção e o caminho da câmera. |
| `live.mse.prepare`, `live.mse.reused` | O painel começou a preparar a transmissão ou o player aproveitou uma conexão já aberta. RTSP e WebRTC têm códigos equivalentes. |
| `live.mse.socket`, `live.mse.negotiated` | O Frigate aceitou o WebSocket e depois informou o formato do vídeo. No WebRTC, o segundo código indica que chegou a resposta da negociação. Se o tempo termina depois disso, a mídia pode não ter chegado. |
| `live.rtsp.ready`, `live.webrtc.ready`, `live.mse.ready`, `live.ready` | Chegou a primeira imagem via RTSP, WebRTC, MSE ou JPEG. |
| `live.fallback` | O app tentou outra conexão. Confira a falha anterior, o nome no go2rtc e a [configuração do vídeo](docs/1.1.md#português). |
| `live.pip.started`, `live.pip.stopped` | O iOS informou que a janela flutuante abriu ou fechou. |
| `live.pip.unsupported`, `live.pip.error` | O iOS informou que o PiP está indisponível ou a prévia falhou. Verifique o código HTTP e teste JPEG em Ao vivo. |
| `clip.download.start`, `clip.http` | Pedido do vídeo e resposta HTTP. Em uma sessão Frigate expirada, o app tenta entrar outra vez e repetir o pedido uma vez. |
| `clip.download.complete` | O arquivo passou nas verificações de tamanho e do início do MP4. `bytes` é o tamanho final e `elapsedMs` é o tempo em milissegundos. A validação é parcial e um vídeo ainda pode ter problemas de decodificação. |
| `clip.download.timeout` | O download ficou 25 segundos sem avançar ou atingiu o prazo total de 10 minutos para gravações por horário ou 3 minutos nos demais downloads. |
| `clip.invalid` | O arquivo está vazio, incompleto ou em formato inesperado. Isso pode ocorrer quando um proxy retorna uma página de login. |
| `clip.presented`, `clip.layout` | O player apareceu e o app mediu a superfície de vídeo. A ordem pode variar em relação ao download. |
| `clip.modal.timeout`, `clip.layout.timeout` | A apresentação da tela ou a medição da superfície de vídeo ultrapassou 15 segundos após o download. |
| `clip.vlc.started`, `clip.vlc.error`, `clip.vlc.timeout` | O VLC informou que iniciou, falhou ou ficou 15 segundos sem sinal de início. O estado informado pelo VLC sozinho não garante a exibição da imagem. |
| `live.*`, `share.*`, `system.*`, `storage.*`, `logs.*` | Ações e falhas em outras telas. |
| `app.memory.warning`, `app.javascript.*` | Aviso de memória do sistema ou erro global de JavaScript. |
| `status` | Código HTTP. 401 ou 403 indicam um problema de acesso, 404 indica um recurso não encontrado e 5xx indica falha do servidor ou de um intermediário. Zero significa que o app ainda não recebeu um código HTTP. |

## Onde ficam os dados

O histórico mantém até 160 entradas no cache local do app, no arquivo `frigate-diagnostics.json`. O sistema pode remover esse cache. O app agrupa as gravações para reduzir escritas em disco. Uma interrupção brusca pode impedir que os últimos registros sejam salvos. Relatórios de falhas nativas do iOS continuam separados.

O diagnóstico permite apenas códigos predefinidos, horários, níveis de gravidade e métricas numéricas. Ele exclui endereços de rede, nomes de câmeras, identificadores de eventos, credenciais, mensagens de erro brutas, imagens e conteúdo das respostas. A tela **Logs do servidor** exibe dados fornecidos pelo próprio Frigate e pode conter informações privadas. Esses logs não são copiados para o diagnóstico local.
