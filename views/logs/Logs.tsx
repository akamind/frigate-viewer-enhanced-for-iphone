import React, {useEffect, useState} from 'react';
import {useIntl} from 'react-intl';
import {Pressable, Text, View} from 'react-native';
import {NavigationFunctionComponent} from 'react-native-navigation';
import {LoadError, Screen} from '../../components/Screen';
import {useStyles} from '../../helpers/colors';
import {logDiagnostic} from '../../helpers/diagnostics';
import {useRest} from '../../helpers/rest';
import {selectServer} from '../../store/settings';
import {useAppSelector} from '../../store/store';
import {useMenu} from '../menu/menuHelpers';
import {LogPreview} from './LogPreview';
import {messages} from './messages';

const services = ['frigate', 'go2rtc', 'nginx'];
const maxLines = 500;

// LogPreview renders an inverted FlatList. Walk backwards so large logs do not
// allocate an array of every line just to show the most recent ones.
function latestLines(text: string) {
  if (typeof text !== 'string' || /^\s*<(?:!doctype|html)/i.test(text)) {
    throw new Error('Invalid log response');
  }
  if (/^\s*\{\s*"(?:totalLines|lines)"/.test(text)) {
    const {lines} = JSON.parse(text);
    if (
      !Array.isArray(lines) ||
      !lines.every(line => typeof line === 'string')
    ) {
      throw new Error('Invalid log lines');
    }
    return lines.slice(-maxLines).reverse() as string[];
  }
  const lines: string[] = [];
  let end = text.length;
  while (end > 0 && lines.length < maxLines) {
    const start = text.lastIndexOf('\n', end - 1) + 1;
    const line = text.slice(start, end).replace(/\r$/, '');
    if (line.length) {
      lines.push(line);
    }
    end = start - 1;
  }
  return lines;
}

export const Logs: NavigationFunctionComponent = ({componentId}) => {
  useMenu(componentId, 'logs');
  const intl = useIntl();
  const server = useAppSelector(selectServer);
  const {get} = useRest();
  const [service, setService] = useState(services[0]);
  const [lines, setLines] = useState<string[]>();
  const [loading, setLoading] = useState(true);
  const [refreshId, setRefreshId] = useState(0);
  const refresh = () => setRefreshId(previous => previous + 1);
  const styles = useStyles(({theme}) => ({
    tabs: {flexDirection: 'row', gap: 8, padding: 12},
    tab: {
      flex: 1,
      minHeight: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surface,
    },
    active: {backgroundColor: theme.link},
    tabText: {color: theme.text, fontSize: 15, fontWeight: '600'},
    selectedText: {color: theme.surface},
    pressed: {opacity: 0.65},
    noLogs: {padding: 20, color: theme.muted, textAlign: 'center'},
  }));

  useEffect(() => {
    setLines(undefined);
    if (!server.host) {
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    get<string>(server, 'logs/' + service, {json: false})
      .then(response => {
        if (current) {
          setLines(latestLines(response));
        }
      })
      .catch(() => {
        if (current) {
          logDiagnostic('logs.load.error', {}, 'error');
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
  }, [server, get, service, refreshId]);

  return (
    <Screen
      componentId={componentId}
      title={intl.formatMessage(messages['topBar.title'])}
      onRefresh={refresh}
      busy={loading}>
      <View style={styles.tabs}>
        {services.map(name => (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{selected: name === service}}
            style={({pressed}) => [
              styles.tab,
              name === service && styles.active,
              pressed && styles.pressed,
            ]}
            onPress={() => setService(name)}>
            <Text
              style={[styles.tabText, name === service && styles.selectedText]}>
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
      {!loading && !lines && <LoadError retry={refresh} />}
      {lines &&
        (lines.length ? (
          <LogPreview key={service} log={{name: service, data: lines}} />
        ) : (
          <Text style={styles.noLogs}>
            {intl.formatMessage(messages.noLogs)}
          </Text>
        ))}
    </Screen>
  );
};
