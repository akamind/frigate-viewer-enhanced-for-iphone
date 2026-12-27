import React, {useCallback, useEffect, useState} from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  AppState,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {Navigation, NavigationFunctionComponent} from 'react-native-navigation';
import {useIntl} from 'react-intl';
import {IconOutline} from '@ant-design/icons-react-native';
import {logDiagnostic} from '../../helpers/diagnostics';
import {makeMessages} from '../../helpers/locale';
import {ui} from '../../helpers/ui';
import {selectServer, Server} from '../../store/settings';
import {useAppSelector} from '../../store/store';
import {LivePreview} from './LivePreview';
import {PictureInPicture} from './PictureInPicture';
import {NativeStream} from './NativeStream';
import {livePlan, Mode, names, Transport} from './liveTransport';

const messages = makeMessages('live', {
  auto: 'Automatic',
  source: 'Connection for this session',
  connecting: 'Connecting',
  fallback: 'Fallback',
  mute: 'Mute',
  unmute: 'Turn sound on',
  silent: 'No audio track',
  expand: 'Full screen',
  restore: 'Show controls',
  pip: 'Picture in Picture',
});
const modes: Mode[] = ['auto', 'rtsp', 'webrtc', 'mse', 'jpeg'];
type CameraPreviewProps = {
  cameraName: string;
  streamName?: string;
  prepared?: Transport;
};
type LiveProps = CameraPreviewProps & {
  server: Server;
  componentId: string;
  pip: boolean;
  setPip: (active: boolean) => void;
};

function LiveSession({
  cameraName,
  streamName,
  prepared,
  componentId,
  server,
  pip,
  setPip,
}: LiveProps) {
  const {formatMessage: t} = useIntl();
  const [choice, setChoice] = useState({
    mode: server.live?.mode ?? 'auto',
    revision: 0,
  });
  const plan = livePlan(server, choice.mode, Platform.OS === 'ios');
  const [index, setIndex] = useState(() =>
    prepared ? Math.max(0, plan.indexOf(prepared)) : 0,
  );
  const [ready, setReady] = useState(false);
  const [audio, setAudio] = useState(false);
  const [muted, setMuted] = useState(true);
  const [full, setFull] = useState(false);
  const via = plan[index] ?? 'jpeg';
  const frame = useCallback((available = false) => {
    setReady(true);
    setAudio(available);
    if (!available) setMuted(true);
  }, []);
  const reset = useCallback(() => {
    setReady(false);
    setMuted(true);
    setAudio(false);
    setFull(false);
  }, []);
  const fallback = useCallback(() => {
    reset();
    logDiagnostic('live.fallback', {}, 'warn');
    setIndex(i => i + 1);
  }, [reset]);
  const chooseSource = () => {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: t(messages.source),
        options: [
          ...modes.map(m => (m === 'auto' ? t(messages.auto) : names[m])),
          t(ui.cancel),
        ],
        cancelButtonIndex: modes.length,
        userInterfaceStyle: 'dark',
      },
      i => {
        if (!modes[i]) return;
        reset();
        setIndex(0);
        setChoice(value => ({mode: modes[i], revision: value.revision + 1}));
      },
    );
  };
  const buttonStyle = ({pressed}: {pressed: boolean}) => [
    s.button,
    pressed && s.pressed,
  ];
  const toggle = () => {
    logDiagnostic(muted ? 'live.unmute' : 'live.mute');
    setMuted(!muted);
  };
  if (pip)
    return (
      <PictureInPicture
        server={server}
        camera={cameraName}
        onExit={() => setPip(false)}
      />
    );
  const close = () =>
    Navigation.dismissModal(componentId).catch(() =>
      logDiagnostic('live.close.error', {}, 'error'),
    );
  return (
    <View style={s.screen}>
      {via === 'jpeg' ? (
        <LivePreview
          key={choice.revision}
          cameraName={cameraName}
          onReady={frame}
        />
      ) : (
        <NativeStream
          key={choice.revision + '-' + via}
          server={server}
          camera={streamName || cameraName}
          via={via}
          onFrame={frame}
          onFail={fallback}
          muted={muted}
        />
      )}
      {!ready && via !== 'jpeg' && (
        <View style={s.loading} pointerEvents="none">
          <ActivityIndicator size="large" color="#8AC7FF" />
          <Text style={s.loadingText}>
            {t(messages.connecting)} · {names[via]}
          </Text>
        </View>
      )}
      <SafeAreaView style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <View style={s.overlay} pointerEvents="box-none">
          {!full && (
            <View style={s.header} pointerEvents="box-none">
              <Pressable
                testID="live-close"
                accessibilityRole="button"
                accessibilityLabel={t(ui.close)}
                style={buttonStyle}
                onPress={close}>
                <IconOutline name="close" size={23} color="white" />
              </Pressable>
              <View style={s.info} pointerEvents="none">
                <Text numberOfLines={1} style={s.title}>
                  {cameraName}
                </Text>
                <View style={s.line}>
                  <View style={[s.dot, ready && s.online]} />
                  <Text
                    testID={ready ? 'live-playing-' + via : 'live-loading'}
                    style={s.status}
                    numberOfLines={1}>
                    {ready ? t(ui.live) : t(ui.preview)} · {names[via]}
                    {index > 0 ? ' · ' + t(messages.fallback) : ''}
                  </Text>
                </View>
              </View>
              {Platform.OS === 'ios' && ready ? (
                <Pressable
                  testID="live-pip"
                  accessibilityRole="button"
                  accessibilityLabel={t(messages.pip)}
                  style={buttonStyle}
                  onPress={() => {
                    reset();
                    setPip(true);
                  }}>
                  <View style={s.pipWindow}>
                    <View style={s.pipInset} />
                  </View>
                  <Text style={s.pipLabel}>PiP</Text>
                </Pressable>
              ) : (
                <View style={s.space} />
              )}
            </View>
          )}
          <View style={s.footer} pointerEvents="box-none">
            {!full && Platform.OS === 'ios' && (
              <Pressable
                testID="live-source"
                accessibilityRole="button"
                accessibilityLabel={t(messages.source)}
                accessibilityValue={{text: names[via]}}
                onPress={chooseSource}
                style={({pressed}) => [
                  s.button,
                  s.source,
                  pressed && s.pressed,
                ]}>
                <Text style={s.sourceTitle}>{names[via]}</Text>
                <IconOutline name="down" size={14} color="white" />
              </Pressable>
            )}
            <View style={s.flex} pointerEvents="none" />
            {!full && via !== 'jpeg' && (
              <Pressable
                testID="live-audio"
                accessibilityRole="button"
                accessibilityState={{disabled: !audio, selected: !muted}}
                accessibilityLabel={t(
                  !audio
                    ? messages.silent
                    : muted
                    ? messages.unmute
                    : messages.mute,
                )}
                onPress={toggle}
                disabled={!audio}
                style={({pressed}) => [
                  s.button,
                  !muted && s.soundOn,
                  !audio && s.disabled,
                  pressed && s.pressed,
                ]}>
                <IconOutline
                  name="sound"
                  size={24}
                  color={muted ? 'white' : '#10253C'}
                />
                {muted && <View style={s.slash} />}
              </Pressable>
            )}
            <Pressable
              testID="live-fullscreen"
              accessibilityRole="button"
              accessibilityLabel={t(full ? messages.restore : messages.expand)}
              style={({pressed}) => [
                s.button,
                full && s.restore,
                pressed && s.pressed,
              ]}
              onPress={() => setFull(!full)}>
              <IconOutline
                name={full ? 'fullscreen-exit' : 'fullscreen'}
                color="white"
                size={23}
              />
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

export const CameraPreview: NavigationFunctionComponent<CameraPreviewProps> = ({
  cameraName,
  streamName,
  prepared,
  componentId,
}) => {
  const server = useAppSelector(selectServer);
  const [pip, setPip] = useState(false);
  const [visible, setVisible] = useState(true);
  const [active, setActive] = useState(
    () => !AppState.currentState || AppState.currentState === 'active',
  );
  useEffect(() => {
    Navigation.mergeOptions(componentId, {
      statusBar: {visible: false, style: 'light', backgroundColor: '#000000'},
    });
    const app = AppState.addEventListener('change', state =>
      setActive(state === 'active'),
    );
    const screen = Navigation.events().registerComponentListener(
      {
        componentDidAppear: () => setVisible(true),
        componentDidDisappear: () => setVisible(false),
      },
      componentId,
    );
    return () => {
      app.remove();
      screen.remove();
    };
  }, [componentId]);
  return (
    <View style={s.screen}>
      {((active && visible) || pip) && (
        <LiveSession
          key={cameraName}
          streamName={streamName}
          prepared={prepared}
          pip={pip}
          setPip={setPip}
          componentId={componentId}
          cameraName={cameraName}
          server={server}
        />
      )}
    </View>
  );
};

const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#000'},
  flex: {flex: 1},
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  loadingText: {marginTop: 16, fontSize: 16, color: '#D5E0ED'},
  overlay: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  button: {
    minWidth: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#20242CF0',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#FFFFFF55',
    alignItems: 'center',
    justifyContent: 'center',
  },
  space: {width: 48},
  pipWindow: {
    width: 23,
    height: 15,
    borderRadius: 3,
    borderWidth: 1.6,
    borderColor: 'white',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: 1,
  },
  pipInset: {width: 10, height: 6, backgroundColor: 'white', borderRadius: 1},
  pipLabel: {color: 'white', fontSize: 10, fontWeight: '700', marginTop: 1},
  info: {
    alignItems: 'center',
    flexShrink: 1,
    backgroundColor: '#0B0D11CF',
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 17,
    marginHorizontal: 8,
  },
  title: {fontSize: 17, fontWeight: '600', color: 'white'},
  line: {flexDirection: 'row', alignItems: 'center', marginTop: 3, gap: 6},
  status: {fontSize: 13, color: '#E2E7F0', flexShrink: 1},
  dot: {width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFB448'},
  online: {backgroundColor: '#42E599'},
  footer: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  source: {flexDirection: 'row', paddingHorizontal: 18, gap: 10},
  sourceTitle: {fontWeight: '600', fontSize: 15, color: 'white'},
  soundOn: {backgroundColor: '#9CD2FF'},
  slash: {
    position: 'absolute',
    height: 2,
    width: 27,
    backgroundColor: 'white',
    transform: [{rotate: '45deg'}],
  },
  disabled: {opacity: 0.55},
  restore: {opacity: 0.6},
  pressed: {opacity: 0.65},
});
