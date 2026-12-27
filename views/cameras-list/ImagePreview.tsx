import React, {FC, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Image, StyleSheet, View} from 'react-native';
import {IconOutline} from '@ant-design/icons-react-native';
import {useAppSelector} from '../../store/store';
import {
  selectCamerasLiveView,
  selectCamerasRefreshFrequency,
  selectServer,
} from '../../store/settings';
import {authorizationHeader, buildServerApiUrl} from '../../helpers/rest';
import {logDiagnostic} from '../../helpers/diagnostics';

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#151D29',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

interface ImagePreviewProps {
  cameraName: string;
  active: boolean;
  refreshId: number;
}

export const ImagePreview: FC<ImagePreviewProps> = ({
  cameraName,
  active,
  refreshId,
}) => {
  const server = useAppSelector(selectServer);
  const live = useAppSelector(selectCamerasLiveView);
  const frequency = useAppSelector(selectCamerasRefreshFrequency);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [stamp, setStamp] = useState<number>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const url = `${buildServerApiUrl(server)}/${encodeURIComponent(
    cameraName,
  )}/latest.jpg`;

  useEffect(() => {
    if (active) {
      setStamp(time => Math.max(Date.now(), (time ?? 0) + 1));
    }
    return () => clearTimeout(timer.current);
  }, [active, url, refreshId, live, frequency]);

  // Wait for each frame to finish instead of prefetching and measuring it twice.
  const nextFrame = (failed: boolean) => {
    if (failed && status !== 'error') {
      logDiagnostic('cameras.image.error', {}, 'error');
    }
    setStatus(failed ? 'error' : 'ready');
    if (active) {
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => setStamp(Date.now()),
        live && !failed ? 200 : Math.max(frequency || 1, 1) * 1000,
      );
    }
  };

  return (
    <View style={styles.frame} pointerEvents="none">
      {stamp !== undefined && (
        <Image
          source={{
            uri: `${url}?bbox=1&ts=${stamp}`,
            headers: authorizationHeader(server),
          }}
          style={StyleSheet.absoluteFill}
          fadeDuration={0}
          resizeMode="cover"
          onLoad={() => nextFrame(false)}
          onError={() => nextFrame(true)}
        />
      )}
      {status === 'loading' && <ActivityIndicator color="white" />}
      {status === 'error' && (
        <IconOutline name="disconnect" size={24} color="white" />
      )}
    </View>
  );
};
