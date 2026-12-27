import React, {useEffect, useState} from 'react';
import {useIntl} from 'react-intl';
import {AppState, ScrollView, Text, View} from 'react-native';
import {Navigation, NavigationFunctionComponent} from 'react-native-navigation';
import {LoadError, Screen} from '../../components/Screen';
import {useStyles} from '../../helpers/colors';
import {logDiagnostic} from '../../helpers/diagnostics';
import {Stats} from '../../helpers/interfaces';
import {useRest} from '../../helpers/rest';
import {selectServer} from '../../store/settings';
import {useAppSelector} from '../../store/store';
import {useMenu} from '../menu/menuHelpers';
import {CameraInfoChart} from './CameraInfoChart';
import {CameraInfo, CameraTable} from './CameraTable';
import {CpuUsageChart} from './CpuUsageChart';
import {DetectorRow, DetectorsTable} from './DetectorsTable';
import {GpuRow, GpusTable} from './GpusTable';
import {messages} from './messages';
import {SectionTitle} from './SectionTitle';
import {SystemInfo} from './SystemInfo';

const refreshInterval = 30000;

function usage(value?: string) {
  // Depending on the Frigate version GPU numbers may include a percent sign.
  const number = parseFloat(value ?? '');
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

function systemData(stats: Stats) {
  const service = stats?.service;
  if (
    !Number.isFinite(service?.uptime) ||
    service.uptime < 0 ||
    !Number.isFinite(new Date(Date.now() - service.uptime * 1000).getTime()) ||
    typeof service.version !== 'string'
  ) {
    throw new Error('Invalid system information');
  }
  const processUsage = (pid?: number) => {
    const data = pid ? stats.cpu_usages?.[pid] : undefined;
    return {cpu: usage(data?.cpu), mem: usage(data?.mem)};
  };

  const detectors: DetectorRow[] = [];
  for (const [name, detector] of Object.entries(stats.detectors ?? {})) {
    if (Number.isFinite(detector?.inference_speed)) {
      detectors.push({
        name,
        inferenceSpeed: detector.inference_speed,
        ...processUsage(detector.pid),
      });
    }
  }
  const gpus: GpuRow[] = [];
  for (const [name, details] of Object.entries(stats.gpu_usages ?? {})) {
    const gpu = usage(details?.gpu);
    const mem = usage(details?.mem);
    if (gpu !== undefined && mem !== undefined) {
      gpus.push({name, gpu, mem});
    }
  }

  const cameras: Record<string, CameraInfo> = Object.create(null);
  for (const [name, camera] of Object.entries(stats.cameras ?? {})) {
    if (
      !camera ||
      ![
        camera.camera_fps,
        camera.process_fps,
        camera.detection_fps,
        camera.skipped_fps,
      ].every(Number.isFinite)
    ) {
      continue;
    }
    cameras[name] = {
      ffmpeg: {fps: camera.camera_fps, ...processUsage(camera.ffmpeg_pid)},
      capture: {fps: camera.process_fps, ...processUsage(camera.capture_pid)},
      detect: {
        fps: camera.detection_fps,
        fps_skipped: camera.skipped_fps,
        ...processUsage(camera.pid),
      },
    };
  }

  return {
    detectors,
    gpus,
    cameras,
    service: {
      ...service,
      latest_version:
        typeof service.latest_version === 'string'
          ? service.latest_version
          : undefined,
      last_updated:
        service.last_updated &&
        Number.isFinite(new Date(service.last_updated * 1000).getTime())
          ? service.last_updated
          : undefined,
    },
  };
}

export const System: NavigationFunctionComponent = ({componentId}) => {
  useMenu(componentId, 'system');
  const intl = useIntl();
  const server = useAppSelector(selectServer);
  const {get} = useRest();
  const [data, setData] = useState<ReturnType<typeof systemData>>();
  const [loading, setLoading] = useState(true);
  const [refreshId, setRefreshId] = useState(0);
  const [visible, setVisible] = useState(true);
  const [foreground, setForeground] = useState(
    () => !AppState.currentState || AppState.currentState === 'active',
  );
  const refresh = () => setRefreshId(previous => previous + 1);
  const styles = useStyles(({theme}) => ({
    wrapper: {padding: 16, gap: 16, paddingBottom: 32},
    section: {borderRadius: 14, backgroundColor: theme.surface, padding: 12},
    camera: {marginBottom: 10},
    title: {color: theme.text, fontWeight: '600', marginVertical: 6},
  }));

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

  useEffect(() => {
    setData(undefined);
  }, [server]);

  useEffect(() => {
    if (!server.host || !visible || !foreground) {
      setLoading(false);
      return;
    }
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      setLoading(true);
      try {
        const stats = await get<Stats>(server, 'stats');
        if (current) {
          setData(systemData(stats));
        }
      } catch {
        if (current) {
          logDiagnostic('system.load.error', {}, 'error');
          setData(undefined);
        }
      } finally {
        if (current) {
          setLoading(false);
          // Schedule the next request only after this one completes.
          timer = setTimeout(load, refreshInterval);
        }
      }
    };
    load();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [server, get, foreground, visible, refreshId]);

  const hasCpuUsage =
    data &&
    (data.gpus.length > 0 || data.detectors.some(d => d.cpu !== undefined));
  const hasCameraUsage =
    data &&
    Object.values(data.cameras).some(info =>
      [info.ffmpeg, info.capture, info.detect].some(
        process => process.cpu !== undefined,
      ),
    );
  return (
    <Screen
      componentId={componentId}
      title={intl.formatMessage(messages['topBar.title'])}
      onRefresh={refresh}
      busy={loading}>
      {!data && !loading && <LoadError retry={refresh} />}
      {data && (
        <ScrollView contentContainerStyle={styles.wrapper}>
          {(data.detectors.length > 0 || data.gpus.length > 0) && (
            <View style={styles.section}>
              {hasCpuUsage && (
                <CpuUsageChart detectors={data.detectors} gpus={data.gpus} />
              )}
              {data.detectors.length > 0 && (
                <>
                  <SectionTitle>
                    {intl.formatMessage(messages['detectors.title'])}
                  </SectionTitle>
                  <DetectorsTable detectors={data.detectors} />
                </>
              )}
              {data.gpus.length > 0 && (
                <>
                  <SectionTitle>
                    {intl.formatMessage(messages['gpus.title'])}
                  </SectionTitle>
                  <GpusTable gpus={data.gpus} />
                </>
              )}
            </View>
          )}
          {Object.keys(data.cameras).length > 0 && (
            <View style={styles.section}>
              <SectionTitle>
                {intl.formatMessage(messages['cameras.title'])}
              </SectionTitle>
              {hasCameraUsage && <CameraInfoChart cameraInfos={data.cameras} />}
              {Object.entries(data.cameras).map(([name, info]) => (
                <View style={styles.camera} key={name}>
                  <Text style={styles.title}>{name}</Text>
                  <CameraTable cameraInfo={info} />
                </View>
              ))}
            </View>
          )}
          <View style={styles.section}>
            <SystemInfo service={data.service} />
          </View>
        </ScrollView>
      )}
    </Screen>
  );
};
