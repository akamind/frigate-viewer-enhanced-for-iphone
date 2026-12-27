import React, {FC, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useIntl} from 'react-intl';
import {ICameraEvent} from '../camera-events/CameraEvent';
import {EventSnapshot} from '../camera-events/EventSnapshot';
import {EventLabels} from '../camera-events/EventLabels';
import {EventTitle} from '../camera-events/EventTitle';
import {messages as eventMessages} from '../camera-events/messages';
import {messages} from './messages';
import {useAppSelector} from '../../store/store';
import {selectServer} from '../../store/settings';
import {useRest} from '../../helpers/rest';
import {useTheme} from '../../helpers/colors';
import {ui} from '../../helpers/ui';
import {logDiagnostic} from '../../helpers/diagnostics';

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#151D29',
  },
});

interface LastEventProps {
  cameraName: string;
  onPress: () => void;
}

export const LastEvent: FC<LastEventProps> = ({cameraName, onPress}) => {
  const intl = useIntl();
  const theme = useTheme();
  const server = useAppSelector(selectServer);
  const {get} = useRest();
  const [event, setEvent] = useState<ICameraEvent | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    setEvent(undefined);
    setFailed(false);
    get<ICameraEvent[]>(server, 'events', {
      queryParams: {cameras: cameraName, limit: '1', include_thumbnails: '0'},
    })
      .then(data => {
        if (!Array.isArray(data)) {
          throw new Error('Invalid events response');
        }
        if (current) {
          setEvent(data[0] ?? null);
        }
      })
      .catch(() => {
        if (current) {
          logDiagnostic('cameras.latest.error', {}, 'error');
          setFailed(true);
          setEvent(null);
        }
      });
    return () => {
      current = false;
    };
  }, [get, server, cameraName]);

  if (event === undefined) {
    return <ActivityIndicator color={theme.link} />;
  }
  if (!event) {
    return (
      <Text style={{color: theme.muted}}>
        {intl.formatMessage(failed ? ui.failed : eventMessages.noEvents)}
      </Text>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={intl.formatMessage(messages.eventsFor, {cameraName})}
      onPress={onPress}>
      <View style={styles.frame} pointerEvents="none">
        <EventSnapshot id={event.id} hasSnapshot={event.has_snapshot} />
        <EventTitle
          startTime={event.start_time}
          endTime={event.end_time}
          retained={event.retain_indefinitely}
        />
        <EventLabels
          endTime={event.end_time}
          label={event.label}
          zones={event.zones ?? []}
          topScore={event.data?.top_score}
        />
      </View>
    </Pressable>
  );
};
