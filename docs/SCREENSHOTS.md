# Frigate Viewer Enhanced for iPhone

[Overview](../README.md) · [Visão geral](../README.pt-BR.md) · [Changes](CHANGES.md) · [Melhorias](MELHORIAS.md)

**Screenshots** · Select any image for the full resolution. These iPhone simulator captures show the real app in Brazilian Portuguese. A local test server supplied color bars and sample events. The setup screen comes from a fresh Release build.

**Telas do app** · Toque em uma imagem para ampliá-la. As capturas são do simulador de iPhone em português. Um servidor local forneceu barras de cores e eventos de teste. A tela de configuração mostra a primeira abertura da versão Release.

## 1. Setup and navigation · Configuração e navegação

| First launch · Primeiro acesso | Menu | Cameras · Câmeras |
| :---: | :---: | :---: |
| [![Add a Frigate server](screenshots/setup.png)](screenshots/setup.png) | [![Main menu](screenshots/menu.png)](screenshots/menu.png) | [![Events and Live actions on each card](screenshots/cameras.png)](screenshots/cameras.png) |

## 2. Find an event · Encontrar um evento

| Events · Histórico | Filters · Filtros | Live preview · Ao vivo |
| :---: | :---: | :---: |
| [![Recordings and snapshots in the event list](screenshots/events.png)](screenshots/events.png) | [![Camera, object, zone and favorite filters](screenshots/filters.png)](screenshots/filters.png) | [![Live preview of the test feed](screenshots/live.png)](screenshots/live.png) |

## 3. Play a recording · Reproduzir uma gravação

| Playing · Reproduzindo | Paused · Em pausa |
| :---: | :---: |
| [<img src="screenshots/playing.png" alt="Playing a 24-second test clip" width="300">](screenshots/playing.png) | [<img src="screenshots/playback.png" alt="Playback paused after retry" width="300">](screenshots/playback.png) |

## 4. Diagnose a failure · Investigar uma falha

The test server returned HTTP 503 on the first download. After a tap on **Tentar novamente**, the server returned 200 and the player started. The diagnostic screen shows the latest entry first.

O servidor de teste devolveu HTTP 503 no primeiro download. Ao tocar em **Tentar novamente**, a resposta seguinte foi 200 e o vídeo começou a tocar. O diagnóstico mostra os registros mais recentes primeiro.

| Retry · Tentar novamente | App diagnostics · Diagnóstico do app |
| :---: | :---: |
| [<img src="screenshots/failure.png" alt="Download error with retry action" width="300">](screenshots/failure.png) | [<img src="screenshots/diagnostics.png" alt="HTTP 503 followed by HTTP 200 and VLC startup" width="300">](screenshots/diagnostics.png) |
