import React, {FC, useCallback, useEffect, useRef, useState} from 'react';
import {useIntl} from 'react-intl';
import {Alert, Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import {
  Navigation,
  OptionsModalPresentationStyle,
} from 'react-native-navigation';
import {IconOutline} from '@ant-design/icons-react-native';
import {useAppDispatch, useAppSelector} from '../../store/store';
import {
  selectCamerasactionWhenPressed,
  selectCamerasNumColumns,
  selectEventsLockLandscapePlaybackOrientation,
  selectServer,
} from '../../store/settings';
import {setFiltersLabels, setFiltersZones} from '../../store/events';
import {useTheme} from '../../helpers/colors';
import {logDiagnostic} from '../../helpers/diagnostics';
import {CameraLabels} from './CameraLabels';
import {ImagePreview} from './ImagePreview';
import {messages} from './messages';
import {CameraAction, useCameraGestures} from './useCameraGestures';
import {messages as eventMessages} from '../camera-events/messages';
import {NativeStream} from '../camera-preview/NativeStream';
import {livePlan, names} from '../camera-preview/liveTransport';

const styles = StyleSheet.create({
  cell: {padding: 6},
  card: {borderRadius: 14, overflow: 'hidden'},
  preview: {overflow: 'hidden'},
  hidden: {opacity: 0},
  badge: {
    position: 'absolute',
    top: 7,
    left: 7,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 3,
    backgroundColor: '#081B34C9',
  },
  protocol: {fontSize: 11, fontWeight: '600', color: '#FFFFFF'},
  caption: {
    minHeight: 44,
    paddingLeft: 10,
    justifyContent: 'center',
  },
  besideMenu: {marginRight: 44},
  name: {fontWeight: '600', fontSize: 16},
  compactName: {fontSize: 14},
  more: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    paddingBottom: 6,
    gap: 4,
  },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 9,
    gap: 6,
  },
  stacked: {flexDirection: 'column', gap: 2, minHeight: 50},
  label: {fontWeight: '600', fontSize: 14, flexShrink: 1},
  compactLabel: {fontSize: 12},
  pressed: {opacity: 0.65},
});

interface CameraTileProps {
  componentId: string;
  cameraName: string;
  streamName?: string;
  prepare: boolean;
  active: boolean;
  refreshId: number;
}

const initialStream = {index: 0, ready: false};

export const CameraTile: FC<CameraTileProps> = ({
  cameraName,
  streamName,
  prepare,
  componentId,
  active,
  refreshId,
}) => {
  const dispatch = useAppDispatch();
  const columns = useAppSelector(selectCamerasNumColumns);
  const opensLive =
    useAppSelector(selectCamerasactionWhenPressed) === 'preview';
  const lock = useAppSelector(selectEventsLockLandscapePlaybackOrientation);
  const navigating = useRef(false);
  const [details, setDetails] = useState(false);
  const server = useAppSelector(selectServer);
  const [stream, setStream] = useState(initialStream);
  const preparing = prepare && !details && !!streamName;
  const prepared = preparing
    ? livePlan(server, server.live?.mode ?? 'auto', true)[stream.index]
    : undefined;
  const ready = prepared && prepared !== 'jpeg' && stream.ready;

  useEffect(() => {
    if (!preparing) setStream(initialStream);
  }, [preparing]);

  // NativeStream's connection must survive unrelated renders and the first frame.
  const onFrame = useCallback(() => {
    setStream(current =>
      current.index === stream.index && !current.ready
        ? {...current, ready: true}
        : current,
    );
  }, [stream.index]);
  const onFail = useCallback(() => {
    setStream(current =>
      current.index === stream.index
        ? {index: current.index + 1, ready: false}
        : current,
    );
  }, [stream.index]);
  const theme = useTheme();
  const intl = useIntl();
  const ios = Platform.OS === 'ios';
  const eventsLabel = intl.formatMessage(messages.eventsFor, {cameraName});
  const liveLabel = intl.formatMessage(messages.liveFor, {cameraName});

  const open = async (action: CameraAction, label?: string) => {
    if (!active || navigating.current) {
      return;
    }
    navigating.current = true;
    setDetails(false);
    try {
      if (action === 'recordings') {
        logDiagnostic('cameras.tap.recordings');
        await Navigation.push(componentId, {
          component: {name: 'Recordings', passProps: {cameraName}},
        });
      } else if (action === 'live') {
        logDiagnostic('cameras.tap.live');
        await Navigation.showModal({
          component: {
            name: 'CameraPreview',
            passProps: {
              cameraName,
              ...(streamName && streamName !== cameraName ? {streamName} : {}),
              ...(prepared ? {prepared} : {}),
            },
            options: {
              modalPresentationStyle: Platform.select({
                ios: OptionsModalPresentationStyle.fullScreen,
              }),
              layout: {
                orientation:
                  Platform.OS === 'ios'
                    ? lock
                      ? ['landscape']
                      : ['portrait', 'landscape']
                    : [lock ? 'sensorLandscape' : 'sensor'],
              },
            },
          },
        });
      } else {
        logDiagnostic('cameras.tap.events');
        if (label) {
          dispatch(setFiltersLabels([label]));
          dispatch(setFiltersZones([]));
        }
        await Navigation.push(componentId, {
          component: {
            name: 'CameraEvents',
            passProps: {cameraNames: [cameraName]},
          },
        });
      }
    } catch {
      logDiagnostic('cameras.navigation.error', {}, 'error');
      Alert.alert(intl.formatMessage(eventMessages['action.failed']));
    } finally {
      navigating.current = false;
    }
  };

  const {handlers, onTap} = useCameraGestures(open);
  const caption = (
    <View style={[styles.caption, !ios && styles.besideMenu]}>
      <Text
        numberOfLines={2}
        style={[
          styles.name,
          columns > 1 && styles.compactName,
          {color: theme.text},
        ]}>
        {cameraName}
      </Text>
    </View>
  );

  return (
    <View style={[styles.cell, {width: `${100 / columns}%`}]}>
      <View style={[styles.card, {backgroundColor: theme.surface}]}>
        <View>
          <View {...handlers}>
            <Pressable
              testID={'camera-' + cameraName}
              accessibilityRole="button"
              accessibilityLabel={ios || opensLive ? liveLabel : eventsLabel}
              accessibilityHint={
                ios ? intl.formatMessage(messages['gesture.hint']) : undefined
              }
              accessibilityActions={
                ios
                  ? [
                      {name: 'activate', label: liveLabel},
                      {name: 'events', label: eventsLabel},
                      {
                        name: 'recordings',
                        label: intl.formatMessage(messages.recordingsFor, {
                          cameraName,
                        }),
                      },
                    ]
                  : undefined
              }
              onAccessibilityAction={
                ios
                  ? ({nativeEvent: {actionName}}) => {
                      if (actionName === 'activate') {
                        return open('live');
                      }
                      if (
                        actionName === 'events' ||
                        actionName === 'recordings'
                      ) {
                        return open(actionName);
                      }
                    }
                  : undefined
              }
              style={({pressed}) => pressed && styles.pressed}
              onPress={ios ? onTap : () => open(opensLive ? 'live' : 'events')}>
              <View style={styles.preview} pointerEvents="none">
                {prepared && prepared !== 'jpeg' && streamName && (
                  <NativeStream
                    key={prepared}
                    dashboard
                    muted
                    via={prepared}
                    camera={streamName}
                    server={server}
                    onFrame={onFrame}
                    onFail={onFail}
                  />
                )}
                <View style={ready && styles.hidden}>
                  <ImagePreview
                    cameraName={cameraName}
                    active={active && !details && !ready}
                    refreshId={refreshId}
                  />
                </View>
              </View>
              {!ios && caption}
            </Pressable>
          </View>
          {ios && (
            <Pressable
              testID={'title-' + cameraName}
              accessibilityRole="button"
              accessibilityLabel={eventsLabel}
              style={({pressed}) => [
                styles.besideMenu,
                pressed && styles.pressed,
              ]}
              onPress={() => open('events')}>
              {caption}
            </Pressable>
          )}
          {ready && (
            <View pointerEvents="none" style={styles.badge}>
              <Text
                testID={'prepared-' + prepared + '-' + cameraName}
                style={styles.protocol}>
                {names[prepared]}
              </Text>
            </View>
          )}
          <Pressable
            testID={'details-' + cameraName}
            accessibilityRole="button"
            accessibilityLabel={`${cameraName}, ${intl.formatMessage(
              messages.lastEvent,
            )}, ${intl.formatMessage(messages.labels)}`}
            style={styles.more}
            onPress={() => setDetails(true)}>
            <IconOutline name="ellipsis" color={theme.muted} size={22} />
          </Pressable>
        </View>
        {!ios && (
          <View style={styles.actions}>
            {(['events', 'live'] as const).map(action => {
              const live = action === 'live';
              const primary = live === opensLive;
              const color = primary ? theme.link : theme.text;
              return (
                <Pressable
                  key={action}
                  testID={action + '-' + cameraName}
                  accessibilityRole="button"
                  accessibilityLabel={live ? liveLabel : eventsLabel}
                  onPress={() => open(action)}
                  style={({pressed}) => [
                    styles.action,
                    columns === 2 && styles.stacked,
                    {
                      backgroundColor: primary
                        ? theme.accentSoft
                        : theme.background,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <IconOutline
                    name={live ? 'video-camera' : 'unordered-list'}
                    color={color}
                    size={18}
                  />
                  {columns < 3 && (
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[
                        styles.label,
                        columns >= 2 && styles.compactLabel,
                        {color},
                      ]}>
                      {intl.formatMessage(messages[action])}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
      {details && (
        <CameraLabels
          cameraName={cameraName}
          onDismiss={() => setDetails(false)}
          onEvents={label => open('events', label)}
        />
      )}
    </View>
  );
};
