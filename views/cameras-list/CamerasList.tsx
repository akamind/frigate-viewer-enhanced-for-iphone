import React, {useEffect, useState} from 'react';
import {useIntl} from 'react-intl';
import {AppState, FlatList, Text, View} from 'react-native';
import {Navigation, NavigationFunctionComponent} from 'react-native-navigation';
import {useRest} from '../../helpers/rest';
import {logDiagnostic} from '../../helpers/diagnostics';
import {
  selectAvailableCameras,
  setAvailableCameras,
  setAvailableLabels,
  setAvailableZones,
} from '../../store/events';
import {selectCamerasNumColumns, selectServer} from '../../store/settings';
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

interface IConfigResponse {
  cameras: Record<string, {zones?: Record<string, unknown>}>;
  objects?: {track?: string[]};
}

export const CamerasList: NavigationFunctionComponent = ({componentId}) => {
  const styles = useStyles(({theme}) => ({
    content: {
      padding: 6,
      paddingBottom: 24,
      flexGrow: 1,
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
        names.forEach(name => {
          Object.keys(config.cameras[name].zones ?? {}).forEach(zone =>
            zones.add(zone),
          );
        });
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
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={3}
        contentContainerStyle={styles.content}
        renderItem={({item}) => (
          <CameraTile
            cameraName={item}
            componentId={componentId}
            active={visible && foreground && !!server.host}
            refreshId={refreshId}
          />
        )}
        keyExtractor={cameraName => cameraName}
        numColumns={numColumns}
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
