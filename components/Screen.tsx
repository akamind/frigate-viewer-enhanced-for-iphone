import React, {FC, PropsWithChildren, ReactNode} from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {IconOutline, OutlineGlyphMapType} from '@ant-design/icons-react-native';
import {Navigation} from 'react-native-navigation';
import {useIntl} from 'react-intl';
import {useAppColorScheme, useTheme} from '../helpers/colors';
import {ui} from '../helpers/ui';
import {logDiagnostic} from '../helpers/diagnostics';

interface IconProps {
  name: OutlineGlyphMapType;
  label: string;
  testID?: string;
  onPress: () => void;
  count?: number;
  busy?: boolean;
  danger?: boolean;
  selected?: boolean;
}
export const IconButton: FC<IconProps> = ({
  name,
  label,
  onPress,
  count,
  testID,
  busy,
  danger,
  selected,
}) => {
  const theme = useTheme();
  const color = danger ? theme.error : theme.link;
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      accessibilityLabel={count ? label + ' (' + count + ')' : label}
      accessibilityState={{selected, disabled: !!busy}}
      disabled={busy}
      onPress={onPress}
      style={({pressed}) => [
        s.icon,
        {
          backgroundColor:
            pressed || selected ? theme.accentSoft : 'transparent',
        },
      ]}>
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <IconOutline name={name} size={23} color={color} />
      )}
      {!!count && <Text style={s.count}>{count}</Text>}
    </Pressable>
  );
};

export const ActionButton: FC<{
  label: string;
  onPress: () => void;
  testID?: string;
}> = ({label, onPress, testID}) => {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      onPress={onPress}
      style={({pressed}) => [
        s.action,
        {backgroundColor: theme.link, opacity: pressed ? 0.72 : 1},
      ]}>
      <Text style={[s.actionText, {color: theme.surface}]}>{label}</Text>
    </Pressable>
  );
};

export const LoadError: FC<{retry: () => void; title?: string}> = ({
  retry,
  title,
}) => {
  const intl = useIntl();
  const theme = useTheme();
  return (
    <View style={s.empty}>
      <Text style={[s.explain, {color: theme.muted}]}>
        {title || intl.formatMessage(ui.failed)}
      </Text>
      <ActionButton onPress={retry} label={intl.formatMessage(ui.retry)} />
    </View>
  );
};

interface Props {
  componentId: string;
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  onRefresh?: () => void;
  busy?: boolean;
}
export const Screen: FC<PropsWithChildren<Props>> = ({
  componentId,
  title,
  subtitle,
  back,
  right,
  children,
  onRefresh,
  busy,
}) => {
  const theme = useTheme();
  const dark = useAppColorScheme() === 'dark';
  const intl = useIntl();
  React.useEffect(() => {
    Navigation.mergeOptions(componentId, {
      topBar: {visible: false},
      statusBar: {
        style: dark ? 'light' : 'dark',
        backgroundColor: theme.surface,
      },
      sideMenu: {left: {enabled: !back}},
    });
  }, [componentId, back, dark, theme]);
  const navigate = () => {
    if (back) {
      Navigation.pop(componentId).catch(() =>
        logDiagnostic('navigation.back.error', {}, 'error'),
      );
    } else {
      Navigation.mergeOptions('Menu', {
        sideMenu: {left: {visible: true, enabled: true}},
      });
    }
  };
  return (
    <SafeAreaView style={[s.shell, {backgroundColor: theme.surface}]}>
      <View style={[s.header, {borderColor: theme.border}]}>
        <IconButton
          name={back ? 'arrow-left' : 'menu'}
          testID={back ? 'nav-back' : 'nav-menu'}
          label={intl.formatMessage(back ? ui.back : ui.menu)}
          onPress={navigate}
        />
        <View style={s.titleArea}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[s.title, {color: theme.text}]}>
            {title}
          </Text>
          {!!subtitle && (
            <Text numberOfLines={1} style={[s.subtitle, {color: theme.muted}]}>
              {subtitle}
            </Text>
          )}
        </View>
        {right}
        {onRefresh && (
          <IconButton
            name="reload"
            label={intl.formatMessage(ui.refresh)}
            busy={busy}
            onPress={onRefresh}
            testID="nav-refresh"
          />
        )}
      </View>
      <View style={{flex: 1, backgroundColor: theme.background}}>
        {children}
      </View>
    </SafeAreaView>
  );
};
const s = StyleSheet.create({
  shell: {flex: 1},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    minHeight: 58,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleArea: {flex: 1, marginHorizontal: 6, paddingVertical: 8},
  title: {fontSize: 22, fontWeight: '700', letterSpacing: -0.5},
  subtitle: {fontSize: 13, marginTop: 2},
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  count: {
    position: 'absolute',
    right: 1,
    top: 1,
    borderRadius: 9,
    overflow: 'hidden',
    textAlign: 'center',
    minWidth: 18,
    paddingHorizontal: 3,
    lineHeight: 18,
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: '#CF3049',
    color: '#fff',
  },
  action: {
    minHeight: 46,
    paddingHorizontal: 22,
    paddingVertical: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 13,
    alignSelf: 'center',
  },
  actionText: {fontSize: 16, fontWeight: '600'},
  empty: {padding: 24, alignItems: 'center', justifyContent: 'center', gap: 14},
  explain: {fontSize: 16, lineHeight: 22, textAlign: 'center'},
});
