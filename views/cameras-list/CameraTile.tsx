import React, {FC, useRef, useState} from 'react';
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
} from '../../store/settings';
import {setFiltersLabels, setFiltersZones} from '../../store/events';
import {useTheme} from '../../helpers/colors';
import {logDiagnostic} from '../../helpers/diagnostics';
import {CameraLabels} from './CameraLabels';
import {ImagePreview} from './ImagePreview';
import {messages} from './messages';
import {messages as eventMessages} from '../camera-events/messages';

const styles = StyleSheet.create({
  cell: {padding: 6},
  card: {borderRadius: 14, overflow: 'hidden'},
  caption: {
    minHeight: 44,
    paddingLeft: 10,
    paddingRight: 44,
    justifyContent: 'center',
  },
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
    paddingHorizontal: 6,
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
  label: {fontWeight: '600', fontSize: 14},
  compactLabel: {fontSize: 12},
  pressed: {opacity: 0.65},
});

interface CameraTileProps {
  componentId: string;
  cameraName: string;
  active: boolean;
  refreshId: number;
}

export const CameraTile: FC<CameraTileProps> = ({
  cameraName,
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
  const theme = useTheme();
  const intl = useIntl();
  const eventsLabel = intl.formatMessage(messages.eventsFor, {cameraName});
  const liveLabel = intl.formatMessage(messages.liveFor, {cameraName});

  const open = async (live: boolean, label?: string) => {
    if (navigating.current) {
      return;
    }
    navigating.current = true;
    setDetails(false);
    try {
      if (live) {
        logDiagnostic('cameras.tap.live');
        await Navigation.showModal({
          component: {
            name: 'CameraPreview',
            passProps: {cameraName},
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

  return (
    <View style={[styles.cell, {width: `${100 / columns}%`}]}>
      <View style={[styles.card, {backgroundColor: theme.surface}]}>
        <View>
          <Pressable
            testID={'camera-' + cameraName}
            accessibilityRole="button"
            accessibilityLabel={opensLive ? liveLabel : eventsLabel}
            style={({pressed}) => pressed && styles.pressed}
            onPress={() => open(opensLive)}>
            <ImagePreview
              cameraName={cameraName}
              active={active && !details}
              refreshId={refreshId}
            />
            <View style={styles.caption}>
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
          </Pressable>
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
                onPress={() => open(live)}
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
                      columns === 2 && styles.compactLabel,
                      {color},
                    ]}>
                    {intl.formatMessage(messages[action])}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
      {details && (
        <CameraLabels
          cameraName={cameraName}
          onDismiss={() => setDetails(false)}
          onEvents={label => open(false, label)}
        />
      )}
    </View>
  );
};
