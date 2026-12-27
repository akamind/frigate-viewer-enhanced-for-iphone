import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
  NativeSyntheticEvent,
  requireNativeComponent,
  StyleSheet,
  ViewProps,
} from 'react-native';
import {Server} from '../../store/settings';
import {loginToFrigate} from '../../helpers/rest';
import {logDiagnostic} from '../../helpers/diagnostics';
import {streamSource, Transport} from './liveTransport';

export interface StreamEvent {
  state:
    | 'frame'
    | 'reused'
    | 'socket'
    | 'negotiated'
    | 'unsupported'
    | 'error'
    | 'ended';
  audio?: boolean;
  status?: number;
}
type NativeProps = ViewProps & {
  uri: string;
  authorization?: string;
  muted: boolean;
  dashboard?: boolean;
  onStreamState: (event: NativeSyntheticEvent<StreamEvent>) => void;
};
type Props = {
  server: Server;
  via: Exclude<Transport, 'jpeg'>;
  camera: string;
  muted: boolean;
  dashboard?: boolean;
  onFrame: (audio: boolean) => void;
  onFail: () => void;
};

// Native managers are only resolved when the iOS live screen needs them.
let rtsp: React.ComponentType<NativeProps> | undefined;
let webrtc: React.ComponentType<NativeProps> | undefined;
function playerFor(via: Props['via']) {
  return via === 'rtsp'
    ? (rtsp ??= requireNativeComponent<NativeProps>('FVRTSPView'))
    : (webrtc ??= requireNativeComponent<NativeProps>('FVWebRTCView'));
}

// The parent replaces this component on camera, session or protocol changes.
export function NativeStream({
  server,
  via,
  camera,
  muted,
  dashboard = false,
  onFrame,
  onFail,
}: Props) {
  const source = useMemo(
    () => streamSource(server, camera, via),
    [server, camera, via],
  );
  const [renewed, setRenewed] = useState(false);
  const [retried, setRetried] = useState(false);
  const attempt = 1 + Number(renewed) + Number(retried);
  const handler = useRef<(id: number, event: StreamEvent) => void>();
  useLayoutEffect(() => {
    const started = Date.now();
    let closed = false;
    let negotiated = false;
    let lastAudio: boolean | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => {
      closed = true;
      clearTimeout(timer);
    };
    const fail = (reason: 'timeout' | 'error' | 'ended', status = 0) => {
      if (closed) return;
      stop();
      logDiagnostic(
        'live.' + via + '.' + reason,
        {elapsedMs: Date.now() - started, status},
        'warn',
      );
      onFail();
    };
    const arm = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => fail('timeout'), ms);
    };
    logDiagnostic('live.' + via + (dashboard ? '.prepare' : '.start'), {
      attempt,
    });
    arm(via === 'rtsp' ? 6500 : 10500);
    if (!source) fail('error');
    let loggingIn = false;
    handler.current = (id, {state, audio, status = 0}) => {
      if (id !== attempt || closed || loggingIn) return;
      if (
        state === 'socket' ||
        state === 'negotiated' ||
        state === 'unsupported'
      ) {
        logDiagnostic('live.' + via + '.' + state, {
          elapsedMs: Date.now() - started,
        });
        if (state === 'negotiated') negotiated = true;
        if (state === 'unsupported') fail('error');
        return;
      }
      if (state === 'frame' || state === 'reused') {
        arm(8000);
        if (lastAudio === undefined)
          logDiagnostic(
            'live.' + via + (state === 'reused' ? '.reused' : '.ready'),
            {
              elapsedMs: Date.now() - started,
            },
          );
        if (lastAudio !== !!audio) {
          lastAudio = !!audio;
          onFrame(lastAudio);
        }
      } else if (
        via === 'mse' &&
        state === 'error' &&
        status === 0 &&
        negotiated &&
        lastAudio === undefined &&
        !retried
      ) {
        // Let WebKit release the failed SourceBuffer before creating a fresh
        // player with the original audio and video negotiation.
        stop();
        const elapsedMs = Date.now() - started;
        timer = setTimeout(() => {
          logDiagnostic(
            'live.mse.retry',
            {attempt: attempt + 1, elapsedMs},
            'warn',
          );
          setRetried(true);
        }, 350);
      } else if (
        status === 401 &&
        via !== 'rtsp' &&
        server.auth === 'frigate' &&
        !renewed
      ) {
        loggingIn = true;
        arm(16000);
        logDiagnostic('live.login', {status});
        loginToFrigate(server).then(
          () => {
            if (!closed) {
              stop();
              setRenewed(true);
            }
          },
          () => fail('error', status),
        );
      } else fail(state, status);
    };
    return () => {
      stop();
      handler.current = undefined;
    };
  }, [
    server,
    via,
    source,
    onFail,
    onFrame,
    renewed,
    retried,
    attempt,
    dashboard,
  ]);

  if (!source) return null;
  const Player = playerFor(via);
  return (
    <Player
      key={attempt}
      {...source}
      muted={muted}
      dashboard={dashboard}
      style={StyleSheet.absoluteFill}
      testID={'live-view-' + via}
      onStreamState={e => handler.current?.(attempt, e.nativeEvent)}
    />
  );
}
