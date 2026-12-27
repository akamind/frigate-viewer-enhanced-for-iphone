import {IconOutline, OutlineGlyphMapType} from '@ant-design/icons-react-native';
import React, {FC} from 'react';
import {useIntl} from 'react-intl';
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {Navigation} from 'react-native-navigation';
import {MenuId} from './menuHelpers';
import {MessageKey, messages} from './messages';
import type {ICameraEventsProps} from '../camera-events/CameraEvents';
import {useTheme} from '../../helpers/colors';
import {logDiagnostic} from '../../helpers/diagnostics';
import {IconButton} from '../../components/Screen';
import {ui} from '../../helpers/ui';

interface IMenuProps {
  current: string;
}

interface IMenuItem<P = {}> {
  id: MenuId;
  icon: OutlineGlyphMapType;
  label?: string;
  view?: string;
  passProps?: P;
  modal?: boolean;
}

export const camerasListMenuItem: IMenuItem = {
  id: 'camerasList',
  icon: 'video-camera',
  view: 'CamerasList',
};

export const cameraEventsMenuItem: IMenuItem = {
  id: 'cameraEvents',
  icon: 'unordered-list',
  view: 'CameraEvents',
};

export const retainedMenuItem: IMenuItem<ICameraEventsProps> = {
  id: 'retained',
  icon: 'star',
  view: 'CameraEvents',
  passProps: {
    retained: true,
  },
};

export const storageMenuItem: IMenuItem = {
  id: 'storage',
  icon: 'pie-chart',
  view: 'Storage',
};

export const systemMenuItem: IMenuItem = {
  id: 'system',
  icon: 'cloud-server',
  view: 'System',
};

export const logsMenuItem: IMenuItem = {
  id: 'logs',
  icon: 'file-text',
  view: 'Logs',
};

export const settingsMenuItem: IMenuItem = {
  id: 'settings',
  icon: 'tool',
  view: 'Settings',
  modal: true,
};

export const authorMenuItem: IMenuItem = {
  id: 'author',
  icon: 'robot',
  view: 'Author',
};

export const reportProblemMenuItem: IMenuItem = {
  id: 'report',
  icon: 'send',
  view: 'Report',
};

export const diagnosticsMenuItem: IMenuItem = {
  id: 'diagnostics',
  icon: 'experiment',
  view: 'Diagnostics',
};
const close = () =>
  Navigation.mergeOptions('Menu', {sideMenu: {left: {visible: false}}});
let navigating = false;
export const navigateToMenuItem =
  ({view, modal, passProps}: IMenuItem) =>
  async () => {
    if (!view || navigating) return;
    navigating = true;
    try {
      close();
      if (modal) {
        await Navigation.showModal({
          component: {
            name: view,
            passProps,
            options: {modal: {swipeToDismiss: false}},
          },
        });
      } else {
        // Main destinations replace one another. Only camera details use push.
        await Navigation.setStackRoot('MainMenu', [
          {
            component: {
              name: view,
              passProps,
              options: {sideMenu: {left: {visible: false, enabled: true}}},
            },
          },
        ]);
      }
    } catch {
      logDiagnostic('navigation.menu.error', {}, 'error');
    } finally {
      navigating = false;
    }
  };

const groups = [
  [camerasListMenuItem, cameraEventsMenuItem, retainedMenuItem],
  [storageMenuItem, systemMenuItem, logsMenuItem],
  [
    settingsMenuItem,
    diagnosticsMenuItem,
    ...(Platform.OS === 'ios' ? [] : [reportProblemMenuItem]),
    authorMenuItem,
  ],
];
export const Menu: FC<IMenuProps> = ({current}) => {
  const theme = useTheme();
  const intl = useIntl();
  return (
    <SafeAreaView style={{flex: 1, backgroundColor: theme.surface}}>
      <View style={s.top}>
        <Text style={[s.brand, {color: theme.text}]}>
          Frigate <Text style={{color: theme.link}}>Local</Text>
        </Text>
        <IconButton
          name="close"
          label={intl.formatMessage(ui.close)}
          onPress={close}
        />
      </View>
      <ScrollView contentContainerStyle={s.content}>
        {groups.map((group, i) => (
          <View key={i} style={[s.group, {borderColor: theme.border}]}>
            {group.map(item => {
              const active = current === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{selected: active}}
                  testID={'menu-' + item.id}
                  onPress={navigateToMenuItem(item)}
                  style={({pressed}) => [
                    s.row,
                    {
                      backgroundColor: pressed
                        ? theme.highlighted
                        : active
                        ? theme.accentSoft
                        : 'transparent',
                    },
                  ]}>
                  <IconOutline
                    name={item.icon}
                    color={active ? theme.link : theme.muted}
                    size={21}
                  />
                  <Text
                    style={[
                      s.label,
                      {
                        color: active ? theme.link : theme.text,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}>
                    {intl.formatMessage(
                      messages[`item.${item.id}.label` as MessageKey],
                    )}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};
const s = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 22,
    paddingRight: 8,
    minHeight: 62,
  },
  brand: {fontSize: 22, fontWeight: '800', letterSpacing: -0.5, flex: 1},
  content: {paddingHorizontal: 10, paddingBottom: 24},
  group: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    gap: 3,
  },
  row: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 14,
    borderRadius: 12,
  },
  label: {flex: 1, fontSize: 16},
});
