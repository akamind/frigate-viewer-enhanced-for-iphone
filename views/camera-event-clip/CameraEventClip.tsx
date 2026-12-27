import React, {
  FC,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Platform,
  SafeAreaView,
  Text,
  View,
} from 'react-native';
import {Navigation, NavigationFunctionComponent} from 'react-native-navigation';
import {useIntl} from 'react-intl';
import VLCPlayer, {State} from '@lunarr/vlc-player';
import {logDiagnostic} from '../../helpers/diagnostics';
import crashlytics from '@react-native-firebase/crashlytics';
import {ZoomableView} from '../../components/ZoomableView';
import {selectServer} from '../../store/settings';
import {useAppSelector} from '../../store/store';
import {ProgressBar} from './ProgressBar';
import {VideoHUD} from './VideoHUD';
import Share from 'react-native-share';
import type {Recording} from '../recordings/openRecording';
import {clipFilename} from '../camera-events/eventHelpers';
import {ICameraEvent} from '../camera-events/CameraEvent';
import {messages} from '../camera-events/messages';
import {IconOutline} from '@ant-design/icons-react-native';
import {Clip, downloadClip} from './downloadClip';

type ICameraEventClipProps = {appeared: boolean} & (
  | {event: ICameraEvent; recording?: never}
  | {recording: Recording; event?: never}
);

interface IVideoPlayerProps {
  path: string;
  onLayoutReady: () => void;
  onStarted: () => void;
  onError: () => void;
}

const ios = Platform.OS === 'ios';
// Let VLC send Ended instead of pausing on the last frame.
const initOptions = ios ? ['--no-color', '--verbose=0'] : undefined;

const styles = StyleSheet.create({
  wrapper: {flex: 1, backgroundColor: '#000'},
  player: {width: '100%', height: '100%'},
  tools: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tool: {
    height: 48,
    width: 48,
    borderRadius: 24,
    backgroundColor: '#22252BEF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#FFFFFF40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {width: 48},
  metadata: {
    flexShrink: 1,
    alignItems: 'center',
    marginHorizontal: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#000000A8',
    borderRadius: 16,
  },
  title: {color: 'white', fontSize: 17, fontWeight: '600'},
  subtitle: {color: '#D6D9E0', fontSize: 13, marginTop: 3},
  status: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: '#000000CC',
    gap: 16,
  },
  text: {color: '#FFFFFF', fontSize: 16, textAlign: 'center'},
  retry: {
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
    justifyContent: 'center',
    backgroundColor: '#65B5FF',
  },
  retryText: {color: '#071621', fontWeight: '600', fontSize: 16},
  pressed: {opacity: 0.65},
});

const VideoPlayer: FC<IVideoPlayerProps> = ({
  path,
  onLayoutReady,
  onStarted,
  onError,
}) => {
  const [paused, setPaused] = useState(false);
  const [progressInfo, setProgressInfo] = useState<State>();
  const player = useRef<VLCPlayer>(null);
  const stopped = useRef(false);
  const started = useRef(false);
  const markStarted = useCallback(() => {
    if (!started.current) {
      started.current = true;
      onStarted();
    }
  }, [onStarted]);
  const [laidOut, setLaidOut] = useState(!ios);
  // setSource attaches VLC to the native view immediately. Wait for the
  // player's own layout, not just the layout of its parent.
  const source = useMemo(() => (laidOut ? {uri: path} : {}), [laidOut, path]);

  const resumeIfStopped = useCallback(() => {
    if (player.current && stopped.current) {
      stopped.current = false;
      player.current.resume(true);
    }
  }, []);

  const onPaused = useCallback(
    (pause: boolean) => {
      if (pause) {
        markStarted();
      } else {
        resumeIfStopped();
      }
      setPaused(pause);
    },
    [markStarted, resumeIfStopped],
  );

  const onStopped = useCallback(() => {
    stopped.current = true;
    setPaused(true);
  }, []);

  const onStateChange = useCallback(
    ({type}: {type: string}) => {
      if (type === 'Playing') {
        markStarted();
        stopped.current = false;
        setPaused(false);
      } else if (type === 'Paused') {
        markStarted();
        setPaused(true);
      } else if (type === 'Stoped') {
        // The iOS bridge spells this differently from the JS wrapper.
        onStopped();
      }
    },
    [markStarted, onStopped],
  );

  const onEnd = useCallback(() => {
    markStarted();
    onStopped();
    setProgressInfo(info => info && {...info, currentTime: info.duration});
  }, [markStarted, onStopped]);

  const seek = useCallback(
    (pos: number) => {
      const restarting = stopped.current;
      resumeIfStopped();
      player.current?.seek(pos);
      // Paused playback may not emit another progress event until resume.
      setProgressInfo(info => info && {...info, currentTime: pos});
      if (restarting) {
        // resume() autoplays even when the controls are still paused.
        player.current?.play(true);
      }
    },
    [resumeIfStopped],
  );

  const video = (
    <VideoHUD
      paused={paused}
      currentTime={progressInfo?.currentTime}
      duration={progressInfo?.duration}
      onPaused={onPaused}
      onSeek={seek}>
      <VLCPlayer
        ref={player}
        paused={paused}
        source={source}
        initOptions={initOptions}
        style={styles.player}
        onLayout={({nativeEvent: {layout}}) => {
          if (!laidOut && layout.width > 0 && layout.height > 0) {
            logDiagnostic('clip.layout', {
              width: layout.width,
              height: layout.height,
            });
            onLayoutReady();
            setLaidOut(true);
          }
        }}
        onProgress={info => {
          if (info.currentTime > 0) {
            markStarted();
          }
          setProgressInfo(info);
        }}
        onVideoStateChange={onStateChange}
        onStopped={onStopped}
        onEnd={onEnd}
        onError={onError}
      />
    </VideoHUD>
  );

  return (
    <>
      {ios ? video : <ZoomableView style={styles.player}>{video}</ZoomableView>}
      {progressInfo && progressInfo.duration > 0 && (
        <ProgressBar
          paused={paused}
          currentTime={progressInfo.currentTime}
          duration={progressInfo.duration}
          onPausePress={onPaused}
          onSeek={seek}
        />
      )}
    </>
  );
};

type Phase = 'download' | 'layout' | 'vlc' | 'ready';
type Failure =
  | 'clip.noRecording'
  | 'clip.downloadError'
  | 'clip.invalid'
  | 'clip.layoutError'
  | 'clip.error';

export const CameraEventClip: NavigationFunctionComponent<
  ICameraEventClipProps
> = ({event, recording, componentId, appeared}) => {
  const media = recording ?? event;
  const eventId = event?.id;
  const server = useAppSelector(selectServer);
  const intl = useIntl();
  const [file, setFile] = useState<Clip>();
  const [progress, setProgress] = useState<number>();
  const [failure, setFailure] = useState<Failure>();
  const [attempt, setAttempt] = useState(1);
  const [phase, setPhase] = useState<Phase>('download');
  // Tapping Retry also confirms presentation if the native event was lost.
  const [didAppear, setDidAppear] = useState(!ios);
  const presented = appeared || didAppear || attempt > 1;

  useLayoutEffect(() => {
    if (ios && !presented) {
      const listener = Navigation.events().registerComponentListener(
        {componentDidAppear: () => setDidAppear(true)},
        componentId,
      );
      return () => listener.remove();
    }
  }, [componentId, presented]);

  useEffect(() => {
    setFailure(undefined);
    setFile(undefined);
    setPhase('download');
    return downloadClip({
      server,
      ...(recording ? {recording} : {eventId: eventId!}),
      attempt,
      onProgress: setProgress,
      onComplete: clip => {
        setPhase(ios ? 'layout' : 'vlc');
        setFile(clip);
      },
      onError: setFailure,
    });
  }, [eventId, recording, server, attempt]);

  useEffect(() => {
    if (failure || (phase !== 'layout' && phase !== 'vlc')) {
      return;
    }
    const timer = setTimeout(() => {
      const error = phase === 'layout' ? 'clip.layoutError' : 'clip.error';
      const diagnostic =
        phase === 'vlc'
          ? 'clip.vlc.timeout'
          : presented
          ? 'clip.layout.timeout'
          : 'clip.modal.timeout';
      logDiagnostic(diagnostic, {attempt}, 'error');
      setFailure(error);
    }, 15000);
    return () => clearTimeout(timer);
  }, [phase, failure, presented, attempt]);

  const onStarted = useCallback(() => {
    logDiagnostic('clip.vlc.started');
    setPhase('ready');
  }, []);

  const share = () => {
    if (file) {
      Share.open({
        url: file.uri,
        filename: clipFilename(media),
        failOnCancel: false,
      }).catch(err => {
        logDiagnostic('clip.share.error', {}, 'error');
        crashlytics().recordError(err);
      });
    }
  };

  const status =
    phase === 'download'
      ? messages['clip.downloading']
      : phase === 'layout'
      ? messages['clip.preparing']
      : messages['clip.starting'];

  return (
    <SafeAreaView style={styles.wrapper}>
      <View style={styles.wrapper}>
        {file && presented && !failure && (
          <VideoPlayer
            path={file.path}
            onLayoutReady={() => setPhase('vlc')}
            onStarted={onStarted}
            onError={() => {
              logDiagnostic('clip.vlc.error', {attempt}, 'error');
              setFailure('clip.error');
            }}
          />
        )}
        {failure ? (
          <View style={styles.status}>
            <IconOutline name="exclamation-circle" size={36} color="#65B5FF" />
            <Text style={styles.text} accessibilityRole="alert">
              {intl.formatMessage(messages[failure])}
            </Text>
            <Pressable
              accessibilityRole="button"
              testID="clip-retry"
              style={({pressed}) => [styles.retry, pressed && styles.pressed]}
              onPress={() => setAttempt(previous => previous + 1)}>
              <Text style={styles.retryText}>
                {intl.formatMessage(messages['action.retry'])}
              </Text>
            </Pressable>
          </View>
        ) : phase !== 'ready' ? (
          <View style={styles.status}>
            <ActivityIndicator size="large" color="#65B5FF" />
            <Text style={styles.text}>
              {intl.formatMessage(status)}
              {phase === 'download' && progress !== undefined
                ? ` ${progress}%`
                : ''}
            </Text>
          </View>
        ) : null}
        <View style={styles.tools} pointerEvents="box-none">
          {ios ? (
            <Pressable
              accessibilityRole="button"
              testID="clip-close"
              accessibilityLabel={intl.formatMessage(messages['action.close'])}
              style={({pressed}) => [styles.tool, pressed && styles.pressed]}
              onPress={() => Navigation.dismissModal(componentId)}>
              <IconOutline name="close" color="white" size={23} />
            </Pressable>
          ) : (
            <View style={styles.spacer} />
          )}
          <View pointerEvents="none" style={styles.metadata}>
            <Text style={styles.title} numberOfLines={1}>
              {media.camera}
            </Text>
            <Text
              style={styles.subtitle}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {intl.formatDate(media.start_time * 1000, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
              {recording
                ? ' – ' +
                  intl.formatTime(recording.end_time * 1000, {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })
                : null}
            </Text>
          </View>
          {file && !failure ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={intl.formatMessage(messages['action.share'])}
              style={({pressed}) => [styles.tool, pressed && styles.pressed]}
              onPress={share}>
              <IconOutline
                name={ios ? 'upload' : 'share-alt'}
                color="white"
                size={24}
              />
            </Pressable>
          ) : (
            <View style={styles.spacer} />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};
