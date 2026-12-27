import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useIntl} from 'react-intl';
import {
  Alert,
  FlatList,
  Platform,
  Text,
  ToastAndroid,
  StyleSheet,
} from 'react-native';
import {
  Navigation,
  NavigationFunctionComponent,
  OptionsModalPresentationStyle,
} from 'react-native-navigation';
import {useRest} from '../../helpers/rest';
import {
  selectFiltersCameras,
  selectFiltersLabels,
  selectFiltersRetained,
  selectFiltersZones,
} from '../../store/events';
import {
  selectEventsLockLandscapePlaybackOrientation,
  selectEventsNumColumns,
  selectServer,
} from '../../store/settings';
import {useAppSelector} from '../../store/store';
import {EventsFilters} from '../events-filters/EventsFilters';
import {useMenu} from '../menu/menuHelpers';
import {logDiagnostic} from '../../helpers/diagnostics';
import {IconButton, LoadError, Screen} from '../../components/Screen';
import {ui} from '../../helpers/ui';
import {CameraEvent, ICameraEvent} from './CameraEvent';
import {EventPager, PAGE_SIZE} from './eventPager';
import {messages} from './messages';
import {useNoServer} from '../settings/useNoServer';
import {Share} from './Share';
import {useStyles} from '../../helpers/colors';
import {Refresh} from '../../components/Refresh';

export interface ICameraEventsProps {
  cameraNames?: string[];
  retained?: boolean;
}

export const CameraEvents: NavigationFunctionComponent<ICameraEventsProps> = ({
  cameraNames,
  retained,
  componentId,
}) => {
  const isSpecificCamera = useMemo(
    () => cameraNames && cameraNames.length === 1,
    [cameraNames],
  );
  useNoServer();
  useMenu(
    componentId,
    !retained
      ? isSpecificCamera
        ? 'camerasList'
        : 'cameraEvents'
      : 'retained',
  );
  const [filtering, setFiltering] = useState(false);
  const presenting = useRef(false);

  const styles = useStyles(({theme}) => ({
    noEvents: {
      padding: 20,
      color: theme.text,
      textAlign: 'center',
    },
  }));

  const listRef = useRef<FlatList<ICameraEvent>>(null);
  const [refreshing, setRefreshing] = useState(true);
  const [events, setEvents] = useState<ICameraEvent[]>([]);
  const pager = useRef<EventPager<ICameraEvent>>();
  const [failedPage, setFailedPage] = useState<'refresh' | 'more'>();
  const [sharedEvent, setSharedEvent] = useState<ICameraEvent>();
  const server = useAppSelector(selectServer);
  const numColumns = useAppSelector(selectEventsNumColumns);
  const filtersCameras = useAppSelector(selectFiltersCameras);
  const filtersLabels = useAppSelector(selectFiltersLabels);
  const filtersZones = useAppSelector(selectFiltersZones);
  const filtersRetained = useAppSelector(selectFiltersRetained);
  const lockLandscapePlaybackOrientation = useAppSelector(
    selectEventsLockLandscapePlaybackOrientation,
  );
  const intl = useIntl();
  const {get} = useRest();

  const filterCount =
    (cameraNames ? 0 : filtersCameras.length) +
    filtersLabels.length +
    filtersZones.length +
    (!retained && filtersRetained ? 1 : 0);
  const title = retained
    ? intl.formatMessage(messages['topBar.retained.title'])
    : isSpecificCamera
    ? cameraNames![0]
    : intl.formatMessage(messages['topBar.general.title']);
  const eventsQueryParams = useMemo(
    () => ({
      ...(cameraNames
        ? {cameras: cameraNames.join(',')}
        : filtersCameras.length > 0
        ? {cameras: filtersCameras.join(',')}
        : {}),
      ...(filtersLabels.length > 0 ? {labels: filtersLabels.join(',')} : {}),
      ...(filtersZones.length > 0 ? {zones: filtersZones.join(',')} : {}),
      ...(retained || filtersRetained ? {favorites: '1'} : {}),
      limit: String(PAGE_SIZE),
      include_thumbnails: '0',
    }),
    [
      cameraNames,
      retained,
      filtersCameras,
      filtersLabels,
      filtersZones,
      filtersRetained,
    ],
  );

  const loadPage = async (first: boolean) => {
    if (first) {
      setFailedPage(undefined);
      pager.current = new EventPager<ICameraEvent>();
      setRefreshing(true);
    }
    const current = pager.current;
    if (!current) {
      return;
    }

    try {
      const page = await current.next(before =>
        get<ICameraEvent[]>(server, 'events', {
          queryParams: {
            ...eventsQueryParams,
            ...(before !== undefined ? {before: String(before)} : {}),
          },
        }),
      );
      if (!page || current !== pager.current) {
        return;
      }
      logDiagnostic(first ? 'events.loaded' : 'events.page', {
        count: page.length,
      });
      setFailedPage(undefined);
      if (first) {
        setEvents(page);
        listRef.current?.scrollToOffset({offset: 0, animated: false});
      } else if (page.length) {
        setEvents(previous => [...previous, ...page]);
      }
    } catch {
      if (current === pager.current) {
        logDiagnostic('events.load.error', {}, 'error');
        setFailedPage(first ? 'refresh' : 'more');
      }
    } finally {
      if (first && current === pager.current) {
        setRefreshing(false);
      }
    }
  };

  const refresh = () => {
    if (server.host) {
      loadPage(true);
    }
  };

  useEffect(() => {
    setEvents([]);
    if (server.host) {
      refresh();
    } else {
      setFailedPage(undefined);
      setRefreshing(false);
    }
    return () => {
      pager.current = undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, eventsQueryParams]);

  const onDelete = useCallback((ids: string[]) => {
    setEvents(previous => previous.filter(event => !ids.includes(event.id)));
  }, []);
  const onRetain = useCallback(
    (id: string, value: boolean) => {
      if (!value && (retained || filtersRetained)) onDelete([id]);
      else
        setEvents(previous =>
          previous.map(event =>
            event.id === id ? {...event, retain_indefinitely: value} : event,
          ),
        );
    },
    [retained, filtersRetained, onDelete],
  );

  const showEventClip = useCallback(
    (event: ICameraEvent) => {
      if (presenting.current) return;
      if (event.has_clip) {
        presenting.current = true;
        logDiagnostic('clip.open');
        Navigation.showModal({
          component: {
            name: 'CameraEventClip',
            passProps: {
              event,
              appeared: Platform.OS !== 'ios',
            },
            options: {
              // Mount the loading view before the presentation callback
              // updates its props, even on the first cold start.
              animations: Platform.select({
                ios: {showModal: {enter: {waitForRender: true}}},
              }),
              modalPresentationStyle:
                Platform.OS === 'ios'
                  ? OptionsModalPresentationStyle.fullScreen
                  : undefined,
              layout: {
                orientation:
                  Platform.OS === 'ios'
                    ? lockLandscapePlaybackOrientation
                      ? ['landscape']
                      : ['portrait', 'landscape']
                    : [
                        lockLandscapePlaybackOrientation
                          ? 'sensorLandscape'
                          : 'sensor',
                      ],
              },
            },
          },
        })
          .then(modalId => {
            if (Platform.OS === 'ios') {
              Navigation.updateProps(modalId, {event, appeared: true});
            }
            logDiagnostic('clip.presented');
          })
          .catch(() => {
            logDiagnostic('clip.presentation.error', {}, 'error');
            Alert.alert(intl.formatMessage(messages['clip.layoutError']));
          })
          .finally(() => {
            presenting.current = false;
          });
      } else {
        const message = intl.formatMessage(messages['toast.noClip']);
        if (Platform.OS === 'android') {
          ToastAndroid.showWithGravity(
            message,
            ToastAndroid.LONG,
            ToastAndroid.TOP,
          );
        } else {
          Alert.alert(message);
        }
      }
    },
    [intl, lockLandscapePlaybackOrientation],
  );

  return (
    <Screen
      title={title}
      componentId={componentId}
      back={!!isSpecificCamera}
      subtitle={
        isSpecificCamera
          ? intl.formatMessage(messages['topBar.general.title'])
          : undefined
      }
      right={
        <IconButton
          name="filter"
          testID="nav-filter"
          label={intl.formatMessage(ui.filter)}
          count={filterCount}
          onPress={() => setFiltering(true)}
        />
      }
      onRefresh={refresh}
      busy={refreshing}>
      {filtering && (
        <EventsFilters
          viewedCameraNames={cameraNames}
          retained={retained}
          close={() => setFiltering(false)}
        />
      )}
      <FlatList
        key={numColumns}
        ListEmptyComponent={
          !refreshing && !failedPage ? (
            <Text style={styles.noEvents}>
              {intl.formatMessage(messages['noEvents'])}
            </Text>
          ) : null
        }
        ref={listRef}
        data={events}
        renderItem={({item}) => (
          <CameraEvent
            event={item}
            onRetain={onRetain}
            onDelete={onDelete}
            onEventPress={showEventClip}
            onShare={setSharedEvent}
          />
        )}
        keyExtractor={data => data.id}
        contentContainerStyle={s.content}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={5}
        onEndReached={
          refreshing || failedPage ? undefined : () => loadPage(false)
        }
        ListFooterComponent={
          failedPage ? (
            <LoadError retry={() => loadPage(failedPage === 'refresh')} />
          ) : null
        }
        onEndReachedThreshold={0.5}
        numColumns={numColumns}
        refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}
      />
      {sharedEvent && (
        <Share
          event={sharedEvent}
          onDismiss={() => setSharedEvent(undefined)}
        />
      )}
    </Screen>
  );
};

const s = StyleSheet.create({content: {padding: 6, paddingBottom: 24}});
