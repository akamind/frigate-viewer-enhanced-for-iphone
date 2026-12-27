import React, {FC, useState} from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {useIntl} from 'react-intl';
import {useAppSelector} from '../../store/store';
import {selectEventsPhotoPreference, selectServer} from '../../store/settings';
import {authorizationHeader, buildServerApiUrl} from '../../helpers/rest';
import {logDiagnostic} from '../../helpers/diagnostics';
import {messages} from './messages';

export const EventSnapshot: FC<{
  id: string;
  hasSnapshot: boolean;
  height?: number;
}> = ({id, hasSnapshot, height = 480}) => {
  const server = useAppSelector(selectServer);
  const prefer = useAppSelector(selectEventsPhotoPreference);
  const [failed, setFailed] = useState<string>();
  const [missing, setMissing] = useState<string>();
  const intl = useIntl();
  const base = buildServerApiUrl(server) + '/events/' + encodeURIComponent(id);
  const primary = base + '/snapshot.jpg?bbox=1&height=' + height;
  const snapshot = hasSnapshot && prefer === 'snapshot' && failed !== primary;
  const uri = snapshot ? primary : base + '/thumbnail.jpg';
  if (missing === uri)
    return (
      <View style={s.empty}>
        <Text style={s.text}>{intl.formatMessage(messages.photoMissing)}</Text>
      </View>
    );
  return (
    <Image
      style={StyleSheet.absoluteFill}
      resizeMode="cover"
      resizeMethod="resize"
      fadeDuration={0}
      source={{uri, headers: authorizationHeader(server)}}
      onError={() => {
        logDiagnostic(
          snapshot ? 'events.snapshot.error' : 'events.thumbnail.error',
          {},
          'warn',
        );
        if (snapshot) setFailed(primary);
        else setMissing(uri);
      }}
    />
  );
};
const s = StyleSheet.create({
  empty: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  text: {color: '#ECF2FF', fontSize: 13},
});
