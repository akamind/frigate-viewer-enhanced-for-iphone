# Frigate Viewer Enhanced for iPhone

[Overview](../README.md) · [Visão geral](../README.pt-BR.md) · [Changes](CHANGES.md) · [Melhorias](MELHORIAS.md)

**Screenshots** · Select any image for the full resolution. These iPhone simulator captures show the real app in Brazilian Portuguese. A local test server supplied color bars and sample events. The setup screen comes from a fresh Release build.

**Telas do app** · Toque em uma imagem para ampliá-la. As capturas são do simulador de iPhone em português. Um servidor local forneceu barras de cores e eventos de teste. A tela de configuração mostra a primeira abertura da versão Release.

The camera dashboard, time lookup, live player and credits show version 1.1. The event and retry examples also include captures from 1.0.

O painel, a busca por horário, o vídeo ao vivo e os créditos mostram a versão 1.1. Os exemplos de eventos e de nova tentativa também incluem capturas da versão 1.0.

## 1. Setup and navigation · Configuração e navegação

| First launch · Primeiro acesso | Menu | Cameras · Câmeras |
| :---: | :---: | :---: |
| [![Add a Frigate server](screenshots/setup.png)](screenshots/setup.png) | [![Main menu](screenshots/menu.png)](screenshots/menu.png) | [![Camera and guide to live, events and recording gestures](screenshots/cameras.png)](screenshots/cameras.png) |

## 2. Find an event · Encontrar um evento

| Events · Histórico | Filters · Filtros | Live preview · Ao vivo |
| :---: | :---: | :---: |
| [![Recordings and snapshots in the event list](screenshots/events.png)](screenshots/events.png) | [![Camera, object, zone and favorite filters](screenshots/filters.png)](screenshots/filters.png) | [![Live preview of the test feed](screenshots/live.png)](screenshots/live.png) |

## 3. Review by time · Rever pelo horário

[How to choose a recording](1.1.md#english) · [Como escolher uma gravação](1.1.md#português)

| Period · Período | Time slots · Trechos | Playback · Reprodução | No video · Sem vídeo |
| :---: | :---: | :---: | :---: |
| [![Time range and native date pickers](screenshots/period.png)](screenshots/period.png) | [![Five-minute slots in a 15-minute search](screenshots/parts.png)](screenshots/parts.png) | [![Synthetic MP4 returned for a time range](screenshots/recording.png)](screenshots/recording.png) | [![Empty time range with a direct download option](screenshots/empty.png)](screenshots/empty.png) |

## 4. Live connections · Conexões ao vivo

| RTSP | WebRTC | MSE | JPEG |
| :---: | :---: | :---: | :---: |
| [![RTSP with PiP button](screenshots/live.png)](screenshots/live.png) | [![WebRTC with audio control](screenshots/webrtc.png)](screenshots/webrtc.png) | [![MSE playing with audio enabled](screenshots/mse.png)](screenshots/mse.png) | [![Refreshed JPEGs](screenshots/jpeg.png)](screenshots/jpeg.png) |

| Landscape · Horizontal | Full screen · Tela cheia |
| :---: | :---: |
| [![Rotated live view](screenshots/landscape.png)](screenshots/landscape.png) | [![Live view with controls hidden](screenshots/fullscreen.png)](screenshots/fullscreen.png) |

## 5. Play an event · Reproduzir um evento

| Playing · Reproduzindo | Paused · Em pausa |
| :---: | :---: |
| [<img src="screenshots/playing.png" alt="Playing a 24-second test clip" width="300">](screenshots/playing.png) | [<img src="screenshots/playback.png" alt="Playback paused after retry" width="300">](screenshots/playback.png) |

## 6. Diagnose a failure · Investigar uma falha

The test server returned HTTP 503 on the first download. After a tap on **Tentar novamente**, the server returned 200 and the player started. The diagnostic screen shows the latest entry first.

O servidor de teste devolveu HTTP 503 no primeiro download. Ao tocar em **Tentar novamente**, a resposta seguinte foi 200 e o vídeo começou a tocar. O diagnóstico mostra os registros mais recentes primeiro.

| Retry · Tentar novamente | App diagnostics · Diagnóstico do app |
| :---: | :---: |
| [<img src="screenshots/failure.png" alt="Download error with retry action" width="300">](screenshots/failure.png) | [<img src="screenshots/diagnostics.png" alt="HTTP 503 followed by HTTP 200 and VLC startup" width="300">](screenshots/diagnostics.png) |

## 7. Credits · Autoria

[<img src="screenshots/author.png" alt="iPhone fork, release and original project credits" width="300">](screenshots/author.png)
