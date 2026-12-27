import React, {useMemo, useState, useSyncExternalStore} from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {NavigationFunctionComponent} from 'react-native-navigation';
import {useIntl} from 'react-intl';
import {IconButton, Screen} from '../../components/Screen';
import {
  Diagnostic,
  readDiagnostics,
  subscribeDiagnostics,
  clearDiagnostics,
  diagnosticText,
  metricText,
} from '../../helpers/diagnostics';
import {useTheme} from '../../helpers/colors';
import {ui} from '../../helpers/ui';
import {useMenu} from '../menu/menuHelpers';
import {messages} from '../camera-events/messages';

function explain({code, metrics: {status = 0}}: Diagnostic) {
  if (code === 'recording.empty') return messages['clip.noRecording'];
  if (status === 401 || status === 403) return ui.access;
  if (status === 404) return ui.notFound;
  if (status >= 500) return ui.serverFailure;
  if (code.endsWith('.timeout')) return ui.httpTimeout;
  if (code.endsWith('.invalid')) return ui.badFile;
  if (code === 'clip.vlc.error') return ui.vlcFailure;
  if (code.endsWith('.network')) return ui.badConnection;
}

const filters = ['all', 'errors', 'clip', 'live', 'network'] as const;
export const Diagnostics: NavigationFunctionComponent = ({componentId}) => {
  useMenu(componentId, 'diagnostics');
  const {formatMessage: t} = useIntl();
  const theme = useTheme();
  const [filter, setFilter] = useState<(typeof filters)[number]>('all');
  const logs = useSyncExternalStore(subscribeDiagnostics, readDiagnostics);
  const visible = useMemo(
    () =>
      logs
        .filter(({code, level}) => {
          if (filter === 'errors') return level !== 'info';
          if (filter === 'live') return code.startsWith('live.');
          if (filter === 'clip') return /^(clip|recording)\./.test(code);
          if (filter === 'network') return /^(api|auth)\./.test(code);
          return true;
        })
        .reverse(),
    [logs, filter],
  );
  const clear = () =>
    Alert.alert(t(ui.deleteLogs), undefined, [
      {text: t(ui.cancel), style: 'cancel'},
      {
        text: t(ui.clear),
        style: 'destructive',
        onPress: () => {
          void clearDiagnostics();
        },
      },
    ]);
  const share = async () => {
    try {
      await Share.share({
        message: [
          'Frigate Local · ' + Platform.OS + ' ' + Platform.Version,
          diagnosticText(visible.slice().reverse()),
        ].join('\n'),
      });
    } catch {
      Alert.alert(t(messages['action.failed']));
    }
  };
  return (
    <Screen
      title={t(ui.diagnostics)}
      componentId={componentId}
      right={
        <>
          {!!visible.length && (
            <IconButton name="share-alt" label={t(ui.share)} onPress={share} />
          )}
          {!!logs.length && (
            <IconButton
              name="delete"
              label={t(ui.clear)}
              onPress={clear}
              danger
            />
          )}
        </>
      }>
      <Text style={[s.note, {color: theme.muted}]}>{t(ui.logNote)}</Text>
      <View style={s.filters}>
        {filters.map(id => {
          const active = filter === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{selected: active}}
              onPress={() => setFilter(id)}
              style={({pressed}) => [
                s.filter,
                {
                  backgroundColor: active ? theme.link : theme.surface,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}>
              <Text
                style={{
                  fontWeight: '600',
                  color: active ? theme.surface : theme.text,
                }}>
                {t(ui[id])}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <FlatList
        data={visible}
        initialNumToRender={10}
        windowSize={5}
        keyExtractor={(item, i) => item.time + '-' + (visible.length - i)}
        ListEmptyComponent={
          <Text style={[s.note, {color: theme.muted}]}>{t(ui.noLogs)}</Text>
        }
        renderItem={({item}) => (
          <View
            style={[
              s.row,
              {backgroundColor: theme.surface, borderColor: theme.border},
            ]}>
            <Text
              style={[
                s.code,
                {color: item.level === 'info' ? theme.text : theme.error},
              ]}>
              {item.code}
            </Text>
            {item.level !== 'info' && explain(item) && (
              <Text style={[s.meta, {color: theme.text}]}>
                {t(explain(item)!)}
              </Text>
            )}
            <Text style={[s.meta, {color: theme.muted}]}>
              {new Date(item.time).toLocaleString()} {metricText(item)}
            </Text>
          </View>
        )}
      />
    </Screen>
  );
};
const s = StyleSheet.create({
  note: {fontSize: 14, lineHeight: 20, margin: 16},
  filters: {
    flexDirection: 'row',
    gap: 6,
    marginHorizontal: 12,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  filter: {
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  code: {
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  meta: {fontSize: 13, marginTop: 5, fontVariant: ['tabular-nums']},
});
