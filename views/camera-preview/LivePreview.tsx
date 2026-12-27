import React, {FC, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  ImageProps,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useIntl} from 'react-intl';
import {IconOutline} from '@ant-design/icons-react-native';
import {useAppSelector} from '../../store/store';
import {selectServer} from '../../store/settings';
import {
  authorizationHeader,
  buildServerApiUrl,
  loginToFrigate,
} from '../../helpers/rest';
import {logDiagnostic} from '../../helpers/diagnostics';
import {ui} from '../../helpers/ui';
import {ZoomableImage} from '../../components/ZoomableImage';

const styles = StyleSheet.create({
  area: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  image: {width: '100%', height: '100%'},
  message: {fontSize: 16, textAlign: 'center', margin: 20, color: 'white'},
  retry: {
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
    justifyContent: 'center',
    backgroundColor: '#65B5FF',
  },
  pressed: {opacity: 0.65},
  retryText: {fontSize: 16, fontWeight: '600', color: '#071621'},
});

export const LivePreview: FC<{cameraName: string; onReady?: () => void}> = ({
  cameraName,
  onReady,
}) => {
  const server = useAppSelector(selectServer);
  const intl = useIntl();
  const [frame, setFrame] = useState<ImageProps>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(1);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let renewed = false;
    let first = true;
    let stamp = 0;
    const base = buildServerApiUrl(server);
    const url = `${base}/${encodeURIComponent(cameraName)}/latest.jpg?bbox=1`;
    setStatus('loading');
    logDiagnostic('live.open', {attempt});

    const fail = (timeout: boolean, code = 0) => {
      if (active) {
        active = false;
        clearTimeout(timer);
        logDiagnostic(
          timeout ? 'live.timeout' : 'live.error',
          {status: code},
          'error',
        );
        setFrame(undefined);
        setStatus('failed');
      }
    };

    // Only one JPEG request at a time. Keep the same ZoomableImage mounted
    // while switching sources so an ongoing pinch isn't interrupted.
    const load = () => {
      if (!active) {
        return;
      }
      let settled = false;
      const started = Date.now();
      stamp = Math.max(started, stamp + 1);
      timer = setTimeout(() => fail(true), 15000);
      setFrame({
        source: {
          uri: `${url}&ts=${stamp}`,
          headers: authorizationHeader(server),
        },
        onLoad: () => {
          if (!active || settled) {
            return;
          }
          settled = true;
          clearTimeout(timer);
          if (first) {
            first = false;
            onReady?.();
            logDiagnostic('live.ready', {elapsedMs: Date.now() - started});
            setStatus('ready');
          }
          timer = setTimeout(load, 250);
        },
        onError: ({nativeEvent}) => {
          if (!active || settled) {
            return;
          }
          settled = true;
          clearTimeout(timer);
          const code =
            Number((nativeEvent as {responseCode?: number}).responseCode) || 0;
          if (code === 401 && server.auth === 'frigate' && !renewed) {
            renewed = true;
            logDiagnostic('live.login', {status: code});
            loginToFrigate(server).then(load, () => fail(false, code));
          } else {
            fail(false, code);
          }
        },
      });
    };
    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [attempt, cameraName, server, onReady]);

  return (
    <View style={styles.area}>
      {frame && (
        <ZoomableImage
          {...frame}
          style={styles.image}
          fadeDuration={0}
          resizeMode="contain"
          resizeMethod="scale"
        />
      )}
      {status === 'loading' && (
        <ActivityIndicator
          style={StyleSheet.absoluteFill}
          color="#65B5FF"
          size="large"
        />
      )}
      {status === 'failed' && (
        <>
          <IconOutline name="disconnect" size={36} color="#65B5FF" />
          <Text style={styles.message} accessibilityRole="alert">
            {intl.formatMessage(ui.failed)}
          </Text>
          <Pressable
            testID="live-retry"
            accessibilityRole="button"
            style={({pressed}) => [styles.retry, pressed && styles.pressed]}
            onPress={() => setAttempt(value => value + 1)}>
            <Text style={styles.retryText}>{intl.formatMessage(ui.retry)}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
};
