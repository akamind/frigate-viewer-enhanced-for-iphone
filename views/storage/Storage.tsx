import React, {useEffect, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {useIntl} from 'react-intl';
import {NavigationFunctionComponent} from 'react-native-navigation';
import {LoadError, Screen} from '../../components/Screen';
import {useStyles} from '../../helpers/colors';
import {logDiagnostic} from '../../helpers/diagnostics';
import {
  CamerasStorage,
  Stats,
  StorageInfo,
  StorageShortPlace,
} from '../../helpers/interfaces';
import {useRest} from '../../helpers/rest';
import {selectServer} from '../../store/settings';
import {useAppSelector} from '../../store/store';
import {useMenu} from '../menu/menuHelpers';
import {CamerasStorageChart} from './CamerasStorageChart';
import {CamerasStorageTable} from './CamerasStorageTable';
import {messages} from './messages';
import {StorageChart} from './StorageChart';
import {StorageTable} from './StorageTable';

function readStorage(stats: Stats): Record<StorageShortPlace, StorageInfo> {
  const paths = stats?.service?.storage;
  const recordings = paths?.['/media/frigate/recordings'];
  const cache = paths?.['/tmp/cache'];
  const shm = paths?.['/dev/shm'];
  if (
    ![recordings, cache, shm].every(
      info =>
        Number.isFinite(info?.total) &&
        info.total > 0 &&
        Number.isFinite(info.used) &&
        info.used >= 0,
    )
  ) {
    throw new Error('Invalid storage statistics');
  }
  return {recordings, cache, shm, clips: paths['/media/frigate/clips']};
}

function readCameras(data: CamerasStorage) {
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    !Object.values(data).every(
      camera =>
        Number.isFinite(camera?.usage_percent) &&
        camera.usage_percent >= 0 &&
        Number.isFinite(camera.usage) &&
        Number.isFinite(camera.bandwidth),
    )
  ) {
    throw new Error('Invalid camera storage statistics');
  }
  return data;
}

export const Storage: NavigationFunctionComponent = ({componentId}) => {
  useMenu(componentId, 'storage');
  const intl = useIntl();
  const {get} = useRest();
  const server = useAppSelector(selectServer);
  const [loading, setLoading] = useState(true);
  const [storage, setStorage] = useState<ReturnType<typeof readStorage>>();
  const [cameras, setCameras] = useState<CamerasStorage>();
  const [refreshId, setRefreshId] = useState(0);
  const refresh = () => setRefreshId(previous => previous + 1);
  const styles = useStyles(({theme}) => ({
    wrapper: {padding: 16, gap: 16, paddingBottom: 32},
    section: {
      borderRadius: 14,
      backgroundColor: theme.surface,
      padding: 12,
      gap: 12,
    },
  }));

  useEffect(() => {
    setStorage(undefined);
    setCameras(undefined);
    if (!server.host) {
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    Promise.allSettled([
      get<Stats>(server, 'stats').then(readStorage),
      get<CamerasStorage>(server, 'recordings/storage').then(readCameras),
    ]).then(([stats, recordings]) => {
      if (!current) {
        return;
      }
      if (stats.status === 'fulfilled') {
        setStorage(stats.value);
      }
      if (recordings.status === 'fulfilled') {
        setCameras(recordings.value);
      }
      if (stats.status === 'rejected' || recordings.status === 'rejected') {
        logDiagnostic('storage.load.error', {}, 'error');
      }
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [get, server, refreshId]);

  return (
    <Screen
      componentId={componentId}
      title={intl.formatMessage(messages['topBar.title'])}
      onRefresh={refresh}
      busy={loading}>
      <ScrollView contentContainerStyle={styles.wrapper}>
        {!loading && (!storage || !cameras) && <LoadError retry={refresh} />}
        {storage && (
          <View style={styles.section}>
            <StorageChart storage={storage} />
            <StorageTable storage={storage} />
          </View>
        )}
        {cameras && Object.keys(cameras).length > 0 && (
          <View style={styles.section}>
            <CamerasStorageChart camerasStorage={cameras} />
            <CamerasStorageTable camerasStorage={cameras} />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
};
