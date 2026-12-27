import React, {FC, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {IconOutline} from '@ant-design/icons-react-native';
import {useIntl} from 'react-intl';
import RNShare from 'react-native-share';
import {useTheme} from '../../helpers/colors';
import {logDiagnostic} from '../../helpers/diagnostics';
import {ui} from '../../helpers/ui';
import {useAppSelector} from '../../store/store';
import {selectServer} from '../../store/settings';
import {downloadClip} from '../camera-event-clip/downloadClip';
import {ICameraEvent} from './CameraEvent';
import {clipFilename, snapshotFilename} from './eventHelpers';
import {messages} from './messages';

interface ShareProps {
  event?: ICameraEvent;
  onDismiss?: () => void;
}

type Kind = 'snapshot' | 'clip';

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#00000077',
    padding: 14,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  sheet: {width: '100%', maxWidth: 460, borderRadius: 20, padding: 12, gap: 8},
  title: {fontSize: 17, fontWeight: '600', textAlign: 'center', margin: 6},
  note: {textAlign: 'center', fontSize: 16, marginVertical: 6},
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 12,
    gap: 10,
  },
  pressed: {opacity: 0.65},
  label: {fontSize: 16, fontWeight: '600'},
});

export const Share: FC<ShareProps> = ({event, onDismiss}) =>
  event ? <Picker key={event.id} event={event} onDismiss={onDismiss} /> : null;

const Picker: FC<ShareProps & {event: ICameraEvent}> = ({event, onDismiss}) => {
  const {formatMessage: t} = useIntl();
  const theme = useTheme();
  const server = useAppSelector(selectServer);
  const [kind, setKind] = useState<Kind>();
  const [progress, setProgress] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const cancel = useRef<() => void>();
  const attempt = useRef(0);

  useEffect(() => () => cancel.current?.(), []);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!sharing) {
        onDismiss?.();
      }
      return true;
    });
    return () => back.remove();
  }, [onDismiss, sharing]);

  function start(selected: Kind) {
    if (cancel.current) {
      return;
    }
    setKind(selected);
    setFailed(false);
    logDiagnostic(selected === 'clip' ? 'share.clip' : 'share.snapshot');
    const snapshot = selected === 'snapshot';
    const cleanup = downloadClip({
      server,
      eventId: event.id,
      kind: selected,
      attempt: ++attempt.current,
      onProgress: setProgress,
      onError: () => {
        cancel.current = undefined;
        setFailed(true);
      },
      onComplete: async file => {
        setSharing(true);
        try {
          await RNShare.open({
            url: file.uri,
            filename: snapshot ? snapshotFilename(event) : clipFilename(event),
            type: snapshot ? 'image/jpeg' : 'video/mp4',
            failOnCancel: false,
          });
          // Android resolves as soon as an app is chosen, before the receiver
          // has opened our FileProvider URI. Give it time to read the cache.
          if (Platform.OS === 'android') {
            setTimeout(cleanup, 60000);
          } else {
            cleanup();
          }
          cancel.current = undefined;
          onDismiss?.();
        } catch {
          cleanup();
          cancel.current = undefined;
          logDiagnostic('share.open.error', {}, 'error');
          setSharing(false);
          setFailed(true);
        }
      },
    });
    cancel.current = cleanup;
  }

  const options: Kind[] = [];
  if (event.has_snapshot) {
    options.push('snapshot');
  }
  if (event.has_clip) {
    options.push('clip');
  }

  // Keep the picker in the existing screen. iOS can present the system share
  // sheet immediately, without waiting for a second native modal to dismiss.
  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <Pressable
        style={StyleSheet.absoluteFill}
        disabled={sharing}
        onPress={onDismiss}
        accessible={false}
      />
      <View style={[styles.sheet, {backgroundColor: theme.surface}]}>
        <Text style={[styles.title, {color: theme.text}]} numberOfLines={1}>
          {t(ui.share)} · {event.camera}
        </Text>
        {failed && kind ? (
          <>
            <Text
              style={[styles.note, {color: theme.error}]}
              accessibilityRole="alert">
              {t(messages['action.failed'])}
            </Text>
            <Pressable
              testID="share-retry"
              accessibilityRole="button"
              style={[styles.action, {backgroundColor: theme.accentSoft}]}
              onPress={() => start(kind)}>
              <Text style={[styles.label, {color: theme.link}]}>
                {t(ui.retry)}
              </Text>
            </Pressable>
          </>
        ) : kind ? (
          <View style={styles.action}>
            <ActivityIndicator color={theme.link} />
            <Text style={[styles.note, {color: theme.text}]}>
              {t(
                messages[
                  kind === 'clip' ? 'share.clip.label' : 'share.snapshot.label'
                ],
              )}
              {progress !== undefined ? ` ${progress}%` : ''}
            </Text>
          </View>
        ) : (
          options.map(option => (
            <Pressable
              key={option}
              testID={'share-' + option}
              accessibilityRole="button"
              style={({pressed}) => [
                styles.action,
                {backgroundColor: theme.accentSoft},
                pressed && styles.pressed,
              ]}
              onPress={() => start(option)}>
              <IconOutline
                name={option === 'clip' ? 'video-camera' : 'picture'}
                size={22}
                color={theme.link}
              />
              <Text style={[styles.label, {color: theme.link}]}>
                {t(
                  messages[
                    option === 'clip'
                      ? 'share.clip.label'
                      : 'share.snapshot.label'
                  ],
                )}
              </Text>
            </Pressable>
          ))
        )}
        <Pressable
          testID="share-cancel"
          accessibilityRole="button"
          style={styles.action}
          disabled={sharing}
          onPress={onDismiss}>
          <Text style={[styles.label, {color: theme.muted}]}>
            {t(ui.cancel)}
          </Text>
        </Pressable>
      </View>
    </View>
  );
};
