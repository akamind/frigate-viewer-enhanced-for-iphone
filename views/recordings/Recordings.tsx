import React, {useEffect, useRef, useState} from 'react';
import {
  Alert,
  FlatList,
  NativeSyntheticEvent,
  Pressable,
  requireNativeComponent,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewProps,
} from 'react-native';
import {NavigationFunctionComponent} from 'react-native-navigation';
import {IconOutline} from '@ant-design/icons-react-native';
import {format, isSameDay} from 'date-fns';
import {useIntl} from 'react-intl';
import {Screen} from '../../components/Screen';
import {useAppColorScheme, useTheme} from '../../helpers/colors';
import {makeMessages, useDateLocale} from '../../helpers/locale';
import {useRest} from '../../helpers/rest';
import {selectLocaleRegion, selectServer} from '../../store/settings';
import {useAppSelector} from '../../store/store';
import type {ICameraEvent} from '../camera-events/CameraEvent';
import {logDiagnostic} from '../../helpers/diagnostics';
import {openRecordedEvent, openRecording} from './openRecording';
import {latestRecording, recordedRange} from './archive';
import {
  AVAILABILITY_SECONDS,
  hasRecording,
  PART_SECONDS,
  rangeError,
  recentRange,
  RecordingRange,
  Segment,
  splitRange,
} from './range';

const messages = makeMessages('recording', {
  title: 'Recordings',
  latest: 'Latest recording',
  lookup: 'Finding the latest recording…',
  lastEvent: 'Latest event with video',
  none: 'Frigate listed no recordings for this camera.',
  unavailable: 'Could not check the archive. You can still select a time.',
  noMatch:
    'No recording listed for this time. Choose another period or try the direct download.',
  tryDirect: 'Try direct download',
  noVideo: 'No video listed',
  retention:
    'To watch periods without motion, Frigate must have saved and retained continuous video for that time.',
  recent: 'Last few minutes',
  minutes: '{minutes} min',
  quick: 'Watch the last {minutes} minutes',
  custom: 'Choose a time range',
  limits: 'Local time · Up to 24 hours per search',
  start: 'Start',
  end: 'End',
  play: 'Play recording',
  search: 'Show recordings',
  invalid: 'Choose a valid date and time.',
  future: 'Choose a time in the past.',
  order: 'The end time must be after the start time.',
  tooLong: 'Choose a period of 24 hours or less.',
  choose: 'Choose a clip',
  parts:
    'Each tap downloads up to 5 minutes. You can try any clip, even if its availability is unconfirmed.',
  longParts:
    'Tap to play up to 5 minutes. To check availability, select a period of 1 hour or less.',
  checking: 'Checking…',
  found: 'Video available',
  unknown: 'Unconfirmed',
  failed: 'Could not open the recording. Try again.',
});

const DatePicker = requireNativeComponent<
  ViewProps & {
    timestamp: number;
    region: string;
    dark: boolean;
    onDateChange: (event: NativeSyntheticEvent<{seconds: number}>) => void;
  }
>('FVDatePicker');

export const Recordings: NavigationFunctionComponent<{cameraName: string}> = ({
  cameraName,
  componentId,
}) => {
  const {formatMessage: t} = useIntl();
  const theme = useTheme();
  const dark = useAppColorScheme() === 'dark';
  const {width, fontScale} = useWindowDimensions();
  const region = useAppSelector(selectLocaleRegion);
  const locale = useDateLocale();
  const server = useAppSelector(selectServer);
  const {get} = useRest();
  const [range, setRange] = useState(() => recentRange(5));
  const [parts, setParts] = useState<RecordingRange[]>([]);
  const [segments, setSegments] = useState<Segment[] | null>();
  const [latest, setLatest] = useState<RecordingRange | null>();
  const [event, setEvent] = useState<ICameraEvent>();
  const [lookupFailed, setLookupFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [missing, setMissing] = useState<RecordingRange>();
  const revision = useRef({id: 0}).current;
  const list = useRef<FlatList<RecordingRange>>(null);
  const opening = useRef(false);
  const error = rangeError(range);
  const duration = range.end - range.start;
  const direct = duration > 0 && duration <= PART_SECONDS;
  const check = duration <= AVAILABILITY_SECONDS;
  const timeFormat =
    new Date(range.start * 1000).getTimezoneOffset() ===
    new Date(range.end * 1000).getTimezoneOffset()
      ? 'p'
      : 'p xxx';

  useEffect(() => {
    let current = true;
    setLatest(undefined);
    setLookupFailed(false);
    setEvent(undefined);
    async function lookup() {
      let result: RecordingRange | null = null;
      try {
        result = await latestRecording(get, server, cameraName, () => current);
        if (!current) return;
        logDiagnostic(result ? 'recording.latest' : 'recording.no_archive');
      } catch {
        if (!current) return;
        logDiagnostic('recording.check_failed', {}, 'warn');
        setLookupFailed(true);
      }
      setLatest(result);
      if (result) return;
      // A separately labeled event is offered only when we cannot locate
      // archived video. Never substitute it for a requested time interval.
      try {
        const items = await get<ICameraEvent[]>(server, 'events', {
          queryParams: {
            cameras: cameraName,
            has_clip: '1',
            limit: '1',
            include_thumbnails: '0',
          },
        });
        const first = items?.[0];
        if (
          current &&
          first?.has_clip &&
          first.camera === cameraName &&
          first.id &&
          Number.isFinite(first.start_time)
        )
          setEvent(first);
      } catch {
        // The archive search remains available if the events API is offline.
      }
    }
    lookup();
    return () => {
      current = false;
      revision.id++;
    };
  }, [cameraName, get, revision, server]);

  async function play(media: RecordingRange | ICameraEvent) {
    if (opening.current) return;
    revision.id++;
    setChecking(false);
    opening.current = true;
    try {
      if ('id' in media) await openRecordedEvent(media);
      else await openRecording(cameraName, media.start, media.end);
    } catch {
      Alert.alert(t(messages.failed));
    } finally {
      opening.current = false;
    }
  }

  function changeRange(next: RecordingRange) {
    revision.id++;
    setChecking(false);
    setRange(next);
    setSegments(undefined);
    setMissing(undefined);
    setParts([]);
  }

  async function search(next: RecordingRange) {
    const blocks = splitRange(next);
    changeRange(next);
    if (!blocks.length) return;
    if (blocks.length > 1) setParts(blocks);
    if (next.end - next.start > AVAILABILITY_SECONDS) return;
    const request = revision.id;
    setChecking(true);
    let rows: Segment[] | null = null;
    try {
      const data = await get<Segment[]>(
        server,
        encodeURIComponent(cameraName) + '/recordings',
        {
          queryParams: {after: String(next.start), before: String(next.end)},
        },
      );
      if (request !== revision.id) return;
      if (Array.isArray(data)) {
        rows = data;
        logDiagnostic('recording.segments', {count: rows.length});
      }
    } catch {
      if (request !== revision.id) return;
      logDiagnostic('recording.check_failed', {}, 'warn');
    }
    setChecking(false);
    setSegments(rows);
    if (rows && !hasRecording(next, rows)) {
      setMissing(next);
      setParts([]);
      return;
    }
    if (blocks.length === 1)
      return play(rows ? recordedRange(next, rows) ?? next : next);
  }

  const available = latest || event;
  const stamp = (value: number) =>
    format(new Date(value * 1000), 'P pp', {locale});
  const header = (
    <View>
      {latest === undefined ? (
        <Text style={[s.note, {color: theme.muted}]}>{t(messages.lookup)}</Text>
      ) : (
        <>
          {!latest && (
            <Text style={[s.note, {color: theme.muted}]}>
              {t(lookupFailed ? messages.unavailable : messages.none)}
            </Text>
          )}
          {available && (
            <Pressable
              testID={latest ? 'recording-latest' : 'recording-event'}
              accessibilityRole="button"
              onPress={() => play(available)}
              style={({pressed}) => [
                s.part,
                {backgroundColor: theme.accentSoft, opacity: pressed ? 0.7 : 1},
              ]}>
              <View style={s.times}>
                <Text style={[s.time, {color: theme.link}]}>
                  {t(latest ? messages.latest : messages.lastEvent)}
                </Text>
                <Text style={[s.note, {color: theme.text}]}>
                  {latest
                    ? stamp(latest.start) +
                      ' – ' +
                      format(
                        new Date(latest.end * 1000),
                        isSameDay(
                          new Date(latest.start * 1000),
                          new Date(latest.end * 1000),
                        )
                          ? 'pp'
                          : 'P pp',
                        {locale},
                      )
                    : stamp(event!.start_time)}
                </Text>
              </View>
              <IconOutline name="play-circle" size={28} color={theme.link} />
            </Pressable>
          )}
        </>
      )}
      <Text style={[s.retention, s.note, {color: theme.muted}]}>
        {t(messages.retention)}
      </Text>
      <Text accessibilityRole="header" style={[s.heading, {color: theme.text}]}>
        {t(messages.recent)}
      </Text>
      <View style={s.quickRow}>
        {[5, 15, 30, 60].map(minutes => (
          <Pressable
            key={minutes}
            testID={'recording-quick-' + minutes}
            accessibilityRole="button"
            accessibilityLabel={t(messages.quick, {minutes})}
            onPress={() => search(recentRange(minutes))}
            style={({pressed}) => [
              s.quick,
              {backgroundColor: theme.accentSoft, opacity: pressed ? 0.7 : 1},
            ]}>
            <Text style={[s.label, {color: theme.link}]}>
              {t(messages.minutes, {minutes})}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={[s.card, {backgroundColor: theme.surface}]}>
        <Text accessibilityRole="header" style={[s.title, {color: theme.text}]}>
          {t(messages.custom)}
        </Text>
        <Text style={[s.note, {color: theme.muted}]}>{t(messages.limits)}</Text>
        {(['start', 'end'] as const).map(field => (
          <View
            key={field}
            style={[
              s.field,
              {borderColor: theme.border},
              width / fontScale < 375 && s.stacked,
            ]}>
            <Text style={[s.label, {color: theme.text}]}>
              {t(messages[field])}
            </Text>
            <DatePicker
              testID={'recording-' + field}
              accessibilityLabel={t(messages[field])}
              region={region}
              dark={dark}
              timestamp={range[field] * 1000}
              style={s.picker}
              onDateChange={({nativeEvent: {seconds}}) => {
                changeRange({...range, [field]: seconds});
              }}
            />
          </View>
        ))}
        {error && (
          <Text
            accessibilityRole="alert"
            style={[s.note, {color: theme.error}]}>
            {t(messages[error])}
          </Text>
        )}
        <Pressable
          testID="recording-search"
          accessibilityRole="button"
          accessibilityState={{disabled: !!error || checking}}
          disabled={!!error || checking}
          onPress={() => search(range)}
          style={({pressed}) => [
            s.action,
            {
              backgroundColor: theme.link,
              opacity: error ? 0.45 : pressed ? 0.7 : 1,
            },
          ]}>
          <IconOutline
            name={direct ? 'play-circle' : 'unordered-list'}
            size={21}
            color={theme.surface}
          />
          <Text style={[s.label, {color: theme.surface}]}>
            {t(
              checking
                ? messages.checking
                : direct
                ? messages.play
                : messages.search,
            )}
          </Text>
        </Pressable>
      </View>
      {missing && (
        <View
          testID="recording-empty"
          style={[s.card, {backgroundColor: theme.surface}]}>
          <Text accessibilityRole="alert" style={[s.note, {color: theme.text}]}>
            {t(messages.noMatch)}
          </Text>
          <Pressable
            testID="recording-direct"
            accessibilityRole="button"
            onPress={() => {
              const requested = splitRange(missing);
              if (requested.length === 1) return play(missing);
              setSegments(null);
              setParts(requested);
              setMissing(undefined);
            }}
            style={s.direct}>
            <Text style={[s.label, {color: theme.link}]}>
              {t(messages.tryDirect)}
            </Text>
          </Pressable>
        </View>
      )}
      {!!parts.length && (
        <View
          key={range.start + '-' + range.end}
          onLayout={({nativeEvent: {layout}}) =>
            list.current?.scrollToOffset({offset: layout.y, animated: true})
          }>
          <Text
            accessibilityRole="header"
            style={[s.heading, {color: theme.text}]}>
            {t(messages.choose)}
          </Text>
          <Text style={[s.note, {color: theme.muted}]}>
            {t(check ? messages.parts : messages.longParts)}
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <Screen
      componentId={componentId}
      back
      title={t(messages.title)}
      subtitle={cameraName}>
      <FlatList
        ref={list}
        contentContainerStyle={s.content}
        ListHeaderComponent={header}
        data={parts}
        keyExtractor={item => String(item.start)}
        initialNumToRender={8}
        windowSize={5}
        renderItem={({item, index}) => {
          const start = new Date(item.start * 1000);
          const end = new Date(item.end * 1000);
          const dates = isSameDay(start, end)
            ? format(start, 'P', {locale})
            : format(start, 'P', {locale}) + ' – ' + format(end, 'P', {locale});
          const found = segments && hasRecording(item, segments);
          const status = !check
            ? null
            : segments === undefined
            ? messages.checking
            : !segments
            ? messages.unknown
            : found
            ? messages.found
            : messages.noVideo;
          return (
            <Pressable
              testID={'recording-part-' + index}
              accessibilityRole="button"
              onPress={() =>
                play(segments ? recordedRange(item, segments) ?? item : item)
              }
              style={({pressed}) => [
                s.part,
                {backgroundColor: pressed ? theme.accentSoft : theme.surface},
              ]}>
              <View style={s.times}>
                <Text style={[s.time, {color: theme.text}]}>
                  {format(start, timeFormat, {locale})} –{' '}
                  {format(end, timeFormat, {locale})}
                </Text>
                <Text style={[s.note, {color: theme.muted}]}>
                  {dates}
                  {status && (
                    <Text style={{color: found ? theme.link : theme.muted}}>
                      {' · ' + t(status)}
                    </Text>
                  )}
                </Text>
              </View>
              <IconOutline name="play-circle" size={26} color={theme.link} />
            </Pressable>
          );
        }}
      />
    </Screen>
  );
};

const s = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 32,
    maxWidth: 650,
    width: '100%',
    alignSelf: 'center',
  },
  retention: {marginTop: 12},
  direct: {minHeight: 44, justifyContent: 'center'},
  note: {fontSize: 14, lineHeight: 20},
  heading: {marginTop: 20, marginBottom: 8, fontWeight: '700', fontSize: 18},
  title: {fontSize: 18, fontWeight: '700', marginBottom: 4},
  quickRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  quick: {
    flexGrow: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  label: {fontSize: 16, fontWeight: '600', flexShrink: 1},
  card: {borderRadius: 16, padding: 14, marginTop: 20},
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stacked: {flexDirection: 'column', alignItems: 'stretch'},
  picker: {height: 46, flexGrow: 1, flexShrink: 1},
  action: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  part: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 9,
    borderRadius: 14,
  },
  times: {flex: 1},
  time: {
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginBottom: 3,
  },
});
