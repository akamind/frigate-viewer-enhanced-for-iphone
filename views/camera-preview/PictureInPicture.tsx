import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  NativeSyntheticEvent,
  Pressable,
  requireNativeComponent,
  StyleSheet,
  Text,
  View,
  ViewProps,
} from 'react-native';
import {useIntl} from 'react-intl';
import {makeMessages} from '../../helpers/locale';
import {logDiagnostic} from '../../helpers/diagnostics';
import {
  authorizationHeader,
  buildServerApiUrl,
  loginToFrigate,
} from '../../helpers/rest';
import {Server} from '../../store/settings';
import {ui} from '../../helpers/ui';

type Status = 'started' | 'stopped' | 'unsupported' | 'error';
type NativeProps = ViewProps & {
  uri: string;
  authorization?: string;
  onPiPState: (
    event: NativeSyntheticEvent<{state: Status; status?: number}>,
  ) => void;
};
let native: React.ComponentType<NativeProps> | undefined;
const messages = makeMessages('live', {
  opening: 'Starting Picture in Picture…',
  floating: 'Live camera in Picture in Picture',
  silentPreview: 'The floating preview uses refreshed images without audio.',
  resume: 'Return to live video',
  unsupported: 'Picture in Picture is unavailable on this device.',
  pipError:
    'Could not start the floating preview. Check the camera connection and try again.',
  pipInterrupted:
    'The floating preview was interrupted. Check the camera connection and try again.',
});

export function PictureInPicture({
  server,
  camera,
  onExit,
}: {
  server: Server;
  camera: string;
  onExit: () => void;
}) {
  const Display = (native ??= requireNativeComponent<NativeProps>('FVPiPView'));
  const {formatMessage: t} = useIntl();
  const [started, setStarted] = useState(false);
  const [renewed, setRenewed] = useState(false);
  const renewing = useRef(false);
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    logDiagnostic('live.pip.open');
    return () => {
      closed.current = true;
    };
  }, []);
  const exit = (state: Status = 'stopped') => {
    if (closed.current) {
      return;
    }
    closed.current = true;
    onExit();
    if (state === 'unsupported') {
      Alert.alert('PiP', t(messages.unsupported));
    } else if (state === 'error') {
      Alert.alert(
        'PiP',
        t(started ? messages.pipInterrupted : messages.pipError),
      );
    }
  };
  const handle = ({
    nativeEvent: {state, status},
  }: NativeSyntheticEvent<{state: Status; status?: number}>) => {
    if (closed.current || renewing.current) {
      return;
    }
    const failed = state === 'error' || state === 'unsupported';
    logDiagnostic('live.pip.' + state, {status}, failed ? 'warn' : 'info');
    if (state === 'started') {
      setStarted(true);
      return;
    }
    if (
      state === 'error' &&
      status === 401 &&
      server.auth === 'frigate' &&
      !started &&
      !renewed
    ) {
      renewing.current = true;
      logDiagnostic('live.login', {status});
      loginToFrigate(server).then(
        () => {
          if (closed.current) {
            return;
          }
          renewing.current = false;
          setRenewed(true);
        },
        () => exit('error'),
      );
      return;
    }
    exit(state);
  };
  return (
    <View style={s.page}>
      <Display
        key={Number(renewed)}
        style={StyleSheet.absoluteFill}
        uri={
          buildServerApiUrl(server) +
          '/' +
          encodeURIComponent(camera) +
          '/latest.jpg?bbox=1&height=360'
        }
        authorization={authorizationHeader(server).Authorization}
        onPiPState={handle}
      />
      <View style={s.status}>
        {!started && <ActivityIndicator color="#89C7FF" size="large" />}
        <Text testID={started ? 'pip-playing' : 'pip-opening'} style={s.title}>
          {t(started ? messages.floating : messages.opening)}
        </Text>
        <Text style={s.hint}>{t(messages.silentPreview)}</Text>
        <Pressable
          testID="pip-return"
          accessibilityRole="button"
          onPress={() => exit()}
          style={({pressed}) => [s.control, pressed && {opacity: 0.7}]}>
          <Text style={s.button}>
            {t(started ? messages.resume : ui.cancel)}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: {flex: 1, backgroundColor: 'black'},
  status: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#060B13CD',
    gap: 12,
    padding: 24,
  },
  title: {color: 'white', fontWeight: '600', fontSize: 19, textAlign: 'center'},
  hint: {color: '#CBD3DF', fontSize: 15, lineHeight: 20, textAlign: 'center'},
  control: {
    paddingHorizontal: 18,
    justifyContent: 'center',
    minHeight: 48,
    backgroundColor: '#9CD2FF',
    borderRadius: 24,
    marginTop: 6,
  },
  button: {fontSize: 16, fontWeight: '600', color: '#10253C'},
});
