import React, {FC} from 'react';
import {useIntl} from 'react-intl';
import {Alert, Pressable, Text, View} from 'react-native';
import {IconOutline} from '@ant-design/icons-react-native';
import {Server} from '../../store/settings';
import {useStyles, useTheme} from '../../helpers/colors';
import {buildServerUrl} from '../../helpers/rest';
import {messages} from './messages';

interface ServerItemProps {
  server: Server;
  onPress: () => void;
  onRemovePress: () => void;
}

export const ServerItem: FC<ServerItemProps> = ({
  server,
  onPress,
  onRemovePress,
}) => {
  const styles = useStyles(({theme}) => ({
    wrapper: {flexDirection: 'row', alignItems: 'center', gap: 8},
    edit: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 12,
    },
    data: {flex: 1, gap: 4},
    url: {color: theme.text, fontWeight: '600', fontSize: 16},
    details: {fontSize: 14, color: theme.muted},
    remove: {
      width: 44,
      height: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    pressed: {opacity: 0.5},
  }));
  const theme = useTheme();
  const intl = useIntl();
  const url = buildServerUrl(server) ?? server.host;
  const remove = intl.formatMessage({
    id: 'settings.action.removeServer',
    defaultMessage: 'Remove server',
  });
  const confirmRemoval = () => {
    Alert.alert(
      remove,
      intl.formatMessage(
        {
          id: 'settings.server.removeConfirm',
          defaultMessage: 'Remove {host} from this app?',
        },
        {host: server.host},
      ),
      [
        {text: intl.formatMessage(messages['action.cancel']), style: 'cancel'},
        {text: remove, style: 'destructive', onPress: onRemovePress},
      ],
    );
  };

  return (
    <View style={styles.wrapper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          intl.formatMessage(messages['action.edit']) + ', ' + url
        }
        style={({pressed}) => [styles.edit, pressed && styles.pressed]}
        onPress={onPress}>
        <IconOutline name="cloud-server" size={22} color={theme.link} />
        <View style={styles.data}>
          <Text style={styles.url}>{url}</Text>
          <Text style={styles.details}>
            {intl.formatMessage(messages['server.auth.label'])}
            {' · '}
            {server.auth === 'none'
              ? intl.formatMessage(messages['server.auth.option.none'])
              : server.auth === 'basic'
              ? 'Basic Auth'
              : 'Frigate'}
          </Text>
        </View>
        <IconOutline name="right" color={theme.muted} size={14} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={remove + ', ' + server.host}
        style={({pressed}) => [styles.remove, pressed && styles.pressed]}
        onPress={confirmRemoval}>
        <IconOutline name="delete" color={theme.error} size={20} />
      </Pressable>
    </View>
  );
};
