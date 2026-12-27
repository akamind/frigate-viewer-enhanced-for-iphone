import React, {memo, useState} from 'react';
import {useIntl} from 'react-intl';
import {
  ActionSheetIOS,
  Alert,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {IconOutline} from '@ant-design/icons-react-native';
import {format, formatRelative} from 'date-fns';
import {
  useRest,
  authorizationHeader,
  buildServerApiUrl,
} from '../../helpers/rest';
import {
  selectEventsNumColumns,
  selectServer,
  selectLocaleDatesDisplay,
} from '../../store/settings';
import {useAppSelector} from '../../store/store';
import {formatVideoTime, useDateLocale} from '../../helpers/locale';
import {useTheme} from '../../helpers/colors';
import {ui} from '../../helpers/ui';
import {messages} from './messages';
import {EventSnapshot} from './EventSnapshot';
import {IconButton} from '../../components/Screen';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {ZoomableImage} from '../../components/ZoomableImage';
import {logDiagnostic} from '../../helpers/diagnostics';

export interface ICameraEvent {
  id: string;
  camera: string;
  thumbnail: string;
  start_time: number;
  end_time: number; // timestamp
  zones: string[];
  area: string | null;
  box: string | null;
  has_clip: boolean;
  has_snapshot: boolean;
  label: string;
  sub_label: string | null;
  plus_id: string | null;
  data: {
    top_score: number; // float [0,1]
  };
  false_positive: null;
  ratio: null;
  region: null;
  retain_indefinitely: boolean;
}

interface Props {
  event: ICameraEvent;
  onDelete: (ids: string[]) => void;
  onEventPress: (event: ICameraEvent) => void;
  onShare: (event: ICameraEvent) => void;
  onRetain: (id: string, retained: boolean) => void;
}
export const CameraEvent = memo(
  ({event, onDelete, onEventPress, onShare, onRetain}: Props) => {
    const {
      id,
      camera,
      has_snapshot,
      has_clip,
      start_time,
      end_time,
      label,
      zones,
      data,
      retain_indefinitely: retained,
    } = event;
    const server = useAppSelector(selectServer);
    const columns = useAppSelector(selectEventsNumColumns);
    const numeric = useAppSelector(selectLocaleDatesDisplay) === 'numeric';
    const [busy, setBusy] = useState(false);
    const [photo, setPhoto] = useState(false);
    const theme = useTheme();
    const intl = useIntl();
    const {post, del} = useRest();
    const locale = useDateLocale();
    const date = new Date(start_time * 1000);
    const time =
      columns === 3
        ? format(date, 'dd/MM HH:mm')
        : numeric
        ? format(date, 'Pp', {locale})
        : formatRelative(date, new Date(), {locale});
    const duration = end_time
      ? formatVideoTime(Math.max(0, end_time - start_time))
      : intl.formatMessage(messages['labels.inProgressLabel']);
    const eventPath = 'events/' + encodeURIComponent(id);
    const change = async (remove: boolean) => {
      if (busy) return;
      setBusy(true);
      try {
        if (remove) {
          await del(server, eventPath, {json: false});
          onDelete([id]);
        } else {
          await (retained ? del : post)(server, eventPath + '/retain', {
            json: false,
          });
          onRetain(id, !retained);
        }
      } catch {
        Alert.alert(intl.formatMessage(messages['action.failed']));
      } finally {
        setBusy(false);
      }
    };
    const cancel = intl.formatMessage(ui.cancel);
    const deleteTitle = intl.formatMessage(messages['action.delete']);
    const toggleTitle = intl.formatMessage(
      messages[retained ? 'action.unretain' : 'action.retain'],
    );
    const shareTitle = intl.formatMessage(messages['action.share']);
    const photoTitle = intl.formatMessage(messages['action.photo']);
    const remove = () =>
      Alert.alert(
        intl.formatMessage(messages['action.confirmDelete']),
        undefined,
        [
          {text: cancel, style: 'cancel'},
          {
            text: deleteTitle,
            style: 'destructive',
            onPress: () => change(true),
          },
        ],
      );
    const details = () => {
      const actions = [
        {text: photoTitle, onPress: () => setPhoto(true)},
        {text: toggleTitle, onPress: () => change(false)},
        ...(has_clip || has_snapshot
          ? [{text: shareTitle, onPress: () => onShare(event)}]
          : []),
        {text: deleteTitle, onPress: remove},
      ];
      if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            title: camera + ' · ' + time,
            options: [...actions.map(a => a.text), cancel],
            cancelButtonIndex: actions.length,
            destructiveButtonIndex: actions.length - 1,
          },
          i => actions[i]?.onPress(),
        );
      } else {
        Alert.alert(
          camera,
          time,
          [
            {text: toggleTitle, onPress: () => change(false)},
            {text: photoTitle, onPress: () => setPhoto(true)},
            {text: deleteTitle, onPress: remove},
          ],
          {cancelable: true},
        );
      }
    };
    const caption = [
      label,
      typeof data?.top_score === 'number'
        ? Math.round(data.top_score * 100) + '%'
        : null,
      ...(zones ?? []),
    ]
      .filter(Boolean)
      .join(' · ');
    const open = () => (has_clip ? onEventPress(event) : setPhoto(true));
    const iconTitle = intl.formatMessage(
      has_clip ? messages['action.play'] : messages['action.photo'],
    );
    return (
      <View style={{width: (100 / columns + '%') as `${number}%`, padding: 5}}>
        <View
          style={[
            s.card,
            {backgroundColor: theme.surface, borderColor: theme.border},
          ]}>
          <Pressable
            accessible
            testID={'event-' + id}
            accessibilityRole="button"
            accessibilityLabel={[
              iconTitle,
              camera,
              time,
              caption,
              duration,
            ].join(', ')}
            onPress={open}
            onLongPress={details}
            style={({pressed}) => ({opacity: pressed ? 0.74 : 1})}>
            <View
              pointerEvents="none"
              style={[s.frame, {aspectRatio: columns === 1 ? 16 / 9 : 1.3}]}>
              <EventSnapshot
                id={id}
                hasSnapshot={has_snapshot}
                height={columns === 1 ? 480 : 270}
              />
              <View style={s.badge}>
                <IconOutline
                  name={has_clip ? 'caret-right' : 'picture'}
                  size={15}
                  color="#fff"
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  style={s.duration}>
                  {duration}
                </Text>
              </View>
              {!!retained && (
                <View style={s.favorite}>
                  <IconOutline name="star" size={17} color="#FFD875" />
                </View>
              )}
            </View>
            <View style={[s.meta, {paddingHorizontal: columns === 3 ? 7 : 12}]}>
              <Text
                style={[
                  s.camera,
                  {color: theme.text, fontSize: columns === 1 ? 17 : 14},
                ]}
                numberOfLines={1}>
                {camera}
              </Text>
              <Text
                style={[
                  s.time,
                  {color: theme.muted, fontSize: columns === 3 ? 12 : 14},
                ]}
                numberOfLines={2}>
                {time}
              </Text>
              {!!caption && (
                <Text
                  numberOfLines={columns === 1 ? 2 : 1}
                  style={[s.caption, {color: theme.link}]}>
                  {caption}
                </Text>
              )}
            </View>
          </Pressable>
          <View style={[s.actions, {borderColor: theme.border}]}>
            {columns === 1 && (
              <Pressable
                accessibilityRole="button"
                onPress={open}
                style={({pressed}) => [s.play, {opacity: pressed ? 0.55 : 1}]}>
                <IconOutline
                  name={has_clip ? 'play-circle' : 'picture'}
                  size={19}
                  color={theme.link}
                />
                <Text
                  style={{color: theme.link, fontSize: 15, fontWeight: '600'}}>
                  {iconTitle}
                </Text>
              </Pressable>
            )}
            {columns < 3 && (
              <IconButton
                name="star"
                selected={retained}
                label={toggleTitle}
                onPress={() => change(false)}
                busy={busy}
              />
            )}
            {(columns < 3 || Platform.OS === 'android') &&
              (has_clip || has_snapshot) && (
                <IconButton
                  name="share-alt"
                  label={shareTitle}
                  onPress={() => onShare(event)}
                />
              )}
            <IconButton
              name="ellipsis"
              label={intl.formatMessage(messages['action.more'])}
              onPress={details}
              busy={busy}
            />
          </View>
        </View>
        {photo && (
          <Modal
            visible
            onRequestClose={() => setPhoto(false)}
            animationType="fade"
            presentationStyle="fullScreen">
            <GestureHandlerRootView style={s.photo}>
              <SafeAreaView style={s.photo}>
                <View style={[s.tools, {backgroundColor: theme.surface}]}>
                  <Text
                    style={[s.photoName, {color: theme.text}]}
                    numberOfLines={1}>
                    {camera}
                  </Text>
                  <IconButton
                    name="close"
                    label={intl.formatMessage(ui.close)}
                    onPress={() => setPhoto(false)}
                  />
                </View>
                <ZoomableImage
                  style={{flex: 1, width: '100%'}}
                  resizeMode="contain"
                  source={{
                    uri:
                      buildServerApiUrl(server) +
                      '/' +
                      eventPath +
                      (has_snapshot
                        ? '/snapshot.jpg?bbox=1'
                        : '/thumbnail.jpg'),
                    headers: authorizationHeader(server),
                  }}
                  onError={() => {
                    logDiagnostic('events.photo.error', {}, 'error');
                    setPhoto(false);
                    Alert.alert(intl.formatMessage(messages.photoMissing));
                  }}
                />
              </SafeAreaView>
            </GestureHandlerRootView>
          </Modal>
        )}
      </View>
    );
  },
);
const s = StyleSheet.create({
  card: {
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  frame: {backgroundColor: '#172335', justifyContent: 'center'},
  badge: {
    position: 'absolute',
    right: 7,
    bottom: 7,
    backgroundColor: '#07101EDB',
    borderRadius: 7,
    flexDirection: 'row',
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 7,
    alignItems: 'center',
    minWidth: 68,
    maxWidth: '94%',
    justifyContent: 'center',
  },
  duration: {
    fontSize: 13,
    color: 'white',
    fontWeight: '600',
    minWidth: 33,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  favorite: {
    position: 'absolute',
    left: 8,
    top: 8,
    padding: 5,
    borderRadius: 14,
    backgroundColor: '#07101EDB',
  },
  meta: {paddingVertical: 10, gap: 4},
  camera: {fontWeight: '700'},
  time: {fontVariant: ['tabular-nums']},
  caption: {fontSize: 13, fontWeight: '500'},
  actions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  play: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 12,
    minHeight: 46,
  },
  photo: {flex: 1, backgroundColor: '#060D18'},
  tools: {
    paddingHorizontal: 16,
    backgroundColor: '#16243A',
    flexDirection: 'row',
    alignItems: 'center',
  },
  photoName: {flex: 1, color: 'white', fontWeight: '600', fontSize: 17},
});
