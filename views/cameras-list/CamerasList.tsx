import React, {useCallback, useEffect, useState} from 'react';
import {useIntl} from 'react-intl';
import {
  AppState,
  FlatList,
  Platform,
  Text,
  View,
  ViewToken,
} from 'react-native';
import {Navigation, NavigationFunctionComponent} from 'react-native-navigation';
import {useRest} from '../../helpers/rest';
import {logDiagnostic} from '../../helpers/diagnostics';
import {
  selectAvailableCameras,
  setAvailableCameras,
  setAvailableLabels,
  setAvailableZones,
} from '../../store/events';
import {
  selectCamerasNumColumns,
  selectServer,
  Server,
} from '../../store/settings';
import {useAppDispatch, useAppSelector} from '../../store/store';
import {useMenu} from '../menu/menuHelpers';
import {navigateToMenuItem, settingsMenuItem} from '../menu/Menu';
import {messages as menuMessages} from '../menu/messages';
import {CameraTile} from './CameraTile';
import {messages} from './messages';
import {messages as eventMessages} from '../camera-events/messages';
import {useNoServer} from '../settings/useNoServer';
import {ActionButton, IconButton, Screen} from '../../components/Screen';
import {ui} from '../../helpers/ui';
import {useStyles} from '../../helpers/colors';
import {Refresh} from '../../components/Refresh';

interface CameraConfig {
  zones?: Record<string, unknown>;
  live?: {streams?: unknown; stream_name?: unknown} | null;
}

interface IConfigResponse {
  cameras: Record<string, CameraConfig>;
  objects?: {track?: string[]};
}

const viewabilityConfig = {
  minimumViewTime: 300,
  itemVisiblePercentThreshold: 45,
};

// Accept go2rtc stream names, never URLs, credentials, or path components.
function validName(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const name = value.trim();
  return (
    !!name && name !== '.' && name !== '..' && !/[\\/:@?#%=&\r\n\t]/.test(value)
  );
}

function streamNameFor(camera: string, live: CameraConfig['live']) {
  const streams = live?.streams;
  if (streams && typeof streams === 'object' && !Array.isArray(streams)) {
    const first = Object.values(streams).find(validName);
    if (first) return first.trim();
  }
  const legacy = live?.stream_name;
  if (validName(legacy)) return legacy.trim();
  return validName(camera) ? camera : undefined;
}

export const CamerasList: NavigationFunctionComponent = ({componentId}) => {
  const styles = useStyles(({theme}) => ({
    content: {
      padding: 6,
      paddingBottom: 24,
      flexGrow: 1,
    },
    guide: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
      paddingVertical: 8,
      gap: 8,
    },
    gesture: {
      color: theme.muted,
      textAlign: 'center',
      fontSize: 13,
      flexShrink: 1,
    },
    empty: {
      padding: 24,
      color: theme.muted,
      textAlign: 'center',
    },
  }));

  useMenu(componentId, 'camerasList');
  useNoServer();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshId, setRefreshId] = useState(0);
  const [directory, setDirectory] = useState<{
    server: Server;
    refreshId: number;
    streams: Map<string, string>;
  }>();
  const [viewable, setViewable] = useState<string[]>([]);
  const onViewableItemsChanged = useCallback(
    ({viewableItems}: {viewableItems: ViewToken[]}) => {
      if (Platform.OS !== 'ios') return;
      const next = viewableItems
        .filter(item => item.isViewable)
        .slice(0, 2)
        .map(item => item.item);
      setViewable(previous =>
        previous.length === next.length &&
        previous.every((name, index) => name === next[index])
          ? previous
          : next,
      );
    },
    [],
  );
  const [visible, setVisible] = useState(true);
  const [foreground, setForeground] = useState(
    () => !AppState.currentState || AppState.currentState === 'active',
  );
  const server = useAppSelector(selectServer);
  const cameras = useAppSelector(selectAvailableCameras);
  const numColumns = useAppSelector(selectCamerasNumColumns);
  const dispatch = useAppDispatch();
  const intl = useIntl();
  const {get} = useRest();
  const active = visible && foreground && !!server.host;
  const streams =
    Platform.OS === 'ios' &&
    directory?.server === server &&
    directory.refreshId === refreshId
      ? directory.streams
      : undefined;
  const prepare =
    active &&
    !loading &&
    !!streams &&
    server.live?.prepare !== false &&
    server.live?.mode !== 'jpeg';

  useEffect(() => {
    const app = AppState.addEventListener('change', state =>
      setForeground(state === 'active'),
    );
    const navigation = Navigation.events().registerComponentListener(
      {
        componentDidAppear: () => setVisible(true),
        componentDidDisappear: () => setVisible(false),
      },
      componentId,
    );
    return () => {
      app.remove();
      navigation.remove();
    };
  }, [componentId]);

  const refresh = () => setRefreshId(id => id + 1);

  useEffect(() => {
    let current = true;
    setDirectory(undefined);
    setFailed(false);
    if (!server.host) {
      dispatch(setAvailableCameras([]));
      setLoading(false);
      return;
    }
    setLoading(true);
    get<IConfigResponse>(server, 'config')
      .then(config => {
        if (!current) {
          return;
        }
        const names = Object.keys(config.cameras);
        const zones = new Set<string>();
        const aliases = new Map<string, string>();
        names.forEach(name => {
          const stream = streamNameFor(name, config.cameras[name].live);
          if (stream) aliases.set(name, stream);
          Object.keys(config.cameras[name].zones ?? {}).forEach(zone =>
            zones.add(zone),
          );
        });
        setDirectory({server, refreshId, streams: aliases});
        dispatch(setAvailableCameras(names));
        dispatch(setAvailableLabels(config.objects?.track ?? []));
        dispatch(setAvailableZones(Array.from(zones)));
        logDiagnostic('cameras.load', {count: names.length});
      })
      .catch(() => {
        if (current) {
          logDiagnostic('cameras.load.error', {}, 'error');
          dispatch(setAvailableCameras([]));
          setFailed(true);
        }
      })
      .finally(() => {
        if (current) {
          setLoading(false);
        }
      });
    return () => {
      current = false;
    };
  }, [server, refreshId, dispatch, get]);

  return (
    <Screen
      componentId={componentId}
      title={intl.formatMessage(messages['topBar.title'])}
      right={
        <IconButton
          name="setting"
          label={intl.formatMessage(menuMessages['item.settings.label'])}
          testID="nav-settings"
          onPress={navigateToMenuItem(settingsMenuItem)}
        />
      }
      onRefresh={server.host ? refresh : undefined}
      busy={loading}>
      <FlatList
        key={numColumns}
        data={cameras}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={3}
        contentContainerStyle={styles.content}
        renderItem={({item}) => (
          <CameraTile
            cameraName={item}
            componentId={componentId}
            active={active}
            streamName={streams?.get(item)}
            prepare={prepare && viewable.includes(item)}
            refreshId={refreshId}
          />
        )}
        keyExtractor={cameraName => cameraName}
        numColumns={numColumns}
        ListHeaderComponent={
          Platform.OS === 'ios' && cameras.length > 0 ? (
            <View
              testID="camera-gesture-guide"
              style={styles.guide}
              accessible
              accessibilityLabel={intl.formatMessage(
                messages['gesture.guide'],
              )}>
              <Text style={styles.gesture}>
                ← {intl.formatMessage(messages.recordings)}
              </Text>
              <Text style={styles.gesture}>
                {intl.formatMessage(messages['gesture.tap'])}
              </Text>
              <Text style={styles.gesture}>
                {intl.formatMessage(messages.events)} →
              </Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          !loading ? (
            <View>
              <Text style={styles.empty}>
                {intl.formatMessage(
                  !server.host
                    ? ui.noServer
                    : failed
                    ? ui.failed
                    : messages.noCameras,
                )}
              </Text>
              {!server.host ? (
                <ActionButton
                  label={intl.formatMessage(
                    menuMessages['item.settings.label'],
                  )}
                  onPress={navigateToMenuItem(settingsMenuItem)}
                />
              ) : failed ? (
                <ActionButton
                  label={intl.formatMessage(eventMessages['action.retry'])}
                  onPress={refresh}
                />
              ) : null}
            </View>
          ) : null
        }
        refreshControl={<Refresh refreshing={loading} onRefresh={refresh} />}
      />
    </Screen>
  );
};
