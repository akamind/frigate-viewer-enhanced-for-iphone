import React, {useEffect, useState} from 'react';
import {
  AppState,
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
import {ui} from '../../helpers/ui';
import {LivePreview} from './LivePreview';

interface CameraPreviewProps {
  cameraName: string;
}

const styles = StyleSheet.create({
  wrapper: {flex: 1, backgroundColor: '#000'},
  header: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  close: {
    height: 48,
    width: 48,
    borderRadius: 24,
    backgroundColor: '#22252BEF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#FFFFFF40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {opacity: 0.65},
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
  spacer: {width: 48},
});

export const CameraPreview: NavigationFunctionComponent<CameraPreviewProps> = ({
  cameraName,
  componentId,
}) => {
  const intl = useIntl();
  const [visible, setVisible] = useState(true);
  const [active, setActive] = useState(
    () => !AppState.currentState || AppState.currentState === 'active',
  );

  useEffect(() => {
    Navigation.mergeOptions(componentId, {
      statusBar: {style: 'light', backgroundColor: '#000000'},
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
    <SafeAreaView style={styles.wrapper}>
      <View style={styles.wrapper}>
        {visible && active && <LivePreview cameraName={cameraName} />}
        <View style={styles.header} pointerEvents="box-none">
          <Pressable
            testID="live-close"
            accessibilityRole="button"
            accessibilityLabel={intl.formatMessage(ui.close)}
            style={({pressed}) => [styles.close, pressed && styles.pressed]}
            onPress={() =>
              Navigation.dismissModal(componentId).catch(() =>
                logDiagnostic('live.close.error', {}, 'error'),
              )
            }>
            <IconOutline name="close" color="white" size={23} />
          </Pressable>
          <View style={styles.metadata} pointerEvents="none">
            <Text style={styles.title} numberOfLines={1}>
              {cameraName}
            </Text>
            <Text style={styles.subtitle}>
              {intl.formatMessage(ui.preview)}
            </Text>
          </View>
          <View style={styles.spacer} />
        </View>
      </View>
    </SafeAreaView>
  );
};
