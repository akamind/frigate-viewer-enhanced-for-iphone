/* eslint-env jest */
import React from 'react';
import {AppState, FlatList, Image, Platform, Pressable} from 'react-native';
import {act, create} from 'react-test-renderer';
import {IntlProvider} from 'react-intl';
import {Navigation} from 'react-native-navigation';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {eventsStore} from '../store/events';
import {initialSettings, saveSettings, settingsStore} from '../store/settings';
import {CamerasList} from '../views/cameras-list/CamerasList';
import {ImagePreview} from '../views/cameras-list/ImagePreview';
import {livePlan} from '../views/camera-preview/liveTransport';
import {ActionButton} from '../components/Screen';
import {logDiagnostic} from '../helpers/diagnostics';

jest.mock('react-native-navigation', () => ({
  OptionsModalPresentationStyle: {fullScreen: 'fullScreen'},
  Navigation: {
    events: () => ({registerComponentListener: mockRegister}),
    mergeOptions: jest.fn(),
    updateProps: jest.fn(),
    showModal: jest.fn(),
    push: jest.fn(),
  },
}));
jest.mock('@ant-design/icons-react-native', () => ({IconOutline: 'Icon'}));
jest.mock('../views/camera-preview/NativeStream', () => ({
  NativeStream: 'NativeStream',
}));
jest.mock('react-native-gesture-handler', () => ({
  RefreshControl: 'Refresh',
}));
jest.mock('../helpers/diagnostics', () => ({logDiagnostic: jest.fn()}));
jest.mock('../store/store', () => {
  const {useDispatch, useSelector} = require('react-redux');
  return {useAppDispatch: useDispatch, useAppSelector: useSelector};
});
jest.mock('../helpers/rest', () => ({
  ...jest.requireActual('../helpers/rest'),
  useRest: () => ({get: mockGet}),
}));

const mockGet = jest.fn();
const mockRegister = jest.fn(() => ({remove: jest.fn()}));
const server = {protocol: 'https', host: 'camera.test'};
const settings = {...initialSettings, servers: [server]};
const originalOS = Platform.OS;
let store;
let screen;
const button = id => screen.root.findByProps({testID: id});
const press = id => button(id).props.onPress();
const touch = (dx = 0, dy = 0, fingers = 1) => ({
  nativeEvent: {
    pageX: 150 + dx,
    pageY: 180 + dy,
    touches: Array(fingers).fill({}),
  },
});
const gestures = () => button('camera-garage').parent.props;
const swipe = async (dx, dy = 0) => {
  const handlers = gestures();
  expect(handlers.onStartShouldSetResponderCapture(touch())).toBe(false);
  expect(handlers.onMoveShouldSetResponderCapture(touch(dx, dy))).toBe(true);
  await act(async () => handlers.onResponderRelease(touch(dx, dy, 0)));
};
const changeAppState = state =>
  AppState.addEventListener.mock.calls.find(([event]) => event === 'change')[1](
    state,
  );
const eventsRoute = {
  component: {name: 'CameraEvents', passProps: {cameraNames: ['garage']}},
};

beforeEach(async () => {
  jest.clearAllMocks();
  mockGet.mockReset().mockResolvedValueOnce({
    cameras: {garage: {}, yard: {}},
    objects: {track: ['person']},
  });
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({remove: jest.fn()});
  store = configureStore({
    reducer: {events: eventsStore.reducer, settings: settingsStore.reducer},
  });
  store.dispatch(saveSettings(settings));
  await act(async () => {
    screen = create(
      <Provider store={store}>
        <IntlProvider locale="en">
          <CamerasList componentId="list" />
        </IntlProvider>
      </Provider>,
    );
  });
  act(() => changeAppState('active'));
});

afterEach(() => {
  act(() => screen.unmount());
  Platform.OS = originalOS;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const list = () => screen.root.findByType(FlatList).props;
const visible = (...names) =>
  act(() =>
    list().onViewableItemsChanged({
      viewableItems: names.map(item => ({item, isViewable: true})),
    }),
  );
const streams = () => screen.root.findAllByType('NativeStream');
const stream = name =>
  button('camera-' + name).findByType('NativeStream').props;
const jpeg = name => button('camera-' + name).findByType(ImagePreview).props;
const local = {...server, host: 'nvr.local'};
const cameras = {
  garage: {
    live: {
      streams: {
        broken: 'rtsp://user:secret@nvr.local',
        empty: ' ',
        low: 'garage_sub',
        high: 'garage_hd',
      },
    },
  },
  yard: {live: {streams: null, stream_name: 'yard-low'}},
  back: {live: {streams: ['bad'], stream_name: 'user:secret@host'}},
};
const switchServer = profile =>
  act(async () => {
    store.dispatch(saveSettings({...settings, servers: [profile]}));
  });

test('prepares two visible muted streams only after loading the current server config', async () => {
  expect(list().viewabilityConfig).toEqual({
    minimumViewTime: 300,
    itemVisiblePercentThreshold: 45,
  });
  const callback = list().onViewableItemsChanged;
  visible('garage', 'yard');
  let finish;
  mockGet.mockReturnValueOnce(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  await switchServer(local);
  expect(streams()).toHaveLength(0);
  await act(async () => finish({cameras}));
  visible('garage', 'yard', 'back');
  expect(list().onViewableItemsChanged).toBe(callback);
  expect(streams()).toHaveLength(2);
  expect(stream('garage')).toMatchObject({
    dashboard: true,
    muted: true,
    camera: 'garage_sub',
    via: 'rtsp',
  });
  expect(stream('yard').camera).toBe('yard-low');
  expect(jpeg('back').active).toBe(true);
  visible('yard', 'back');
  expect(streams()).toHaveLength(2);
  expect(stream('back').camera).toBe('back');
  expect(button('camera-garage').findAllByType('NativeStream')).toHaveLength(0);
  expect(JSON.stringify(logDiagnostic.mock.calls)).not.toContain('secret');
});

test('the first frame pauses only that JPEG and hands the right source to live view', async () => {
  mockGet.mockResolvedValueOnce({cameras});
  await switchServer(local);
  visible('garage', 'yard');
  const {onFrame, onFail} = stream('garage');
  expect(jpeg('garage').active).toBe(true);
  expect(button('camera-garage').findByType(Image).props.source.uri).toContain(
    '/garage/latest.jpg',
  );
  act(() => onFrame(false));
  expect(button('prepared-rtsp-garage').props.children).toBe('RTSP');
  expect(stream('garage')).toMatchObject({onFrame, onFail});
  expect(jpeg('garage').active).toBe(false);
  expect(jpeg('yard').active).toBe(true);
  await act(async () => press('camera-garage'));
  expect(Navigation.showModal.mock.lastCall[0].component.passProps).toEqual({
    cameraName: 'garage',
    streamName: 'garage_sub',
    prepared: 'rtsp',
  });
  expect(stream('garage').onFrame).toBe(onFrame);
  await swipe(75, 7);
  expect(Navigation.push).toHaveBeenCalledWith('list', eventsRoute);
  await swipe(-65, 5);
  expect(Navigation.push.mock.lastCall[1].component).toEqual({
    name: 'Recordings',
    passProps: {cameraName: 'garage'},
  });
});

test('each tile advances independently and stays on JPEG until refresh', async () => {
  mockGet.mockResolvedValueOnce({cameras});
  await switchServer(local);
  visible('garage', 'yard');
  const plan = livePlan(local, 'auto', true);
  act(() => stream('garage').onFrame(false));
  for (const via of plan.slice(0, -1)) {
    expect(stream('garage').via).toBe(via);
    const {onFail} = stream('garage');
    act(() => {
      onFail();
      onFail();
    });
    expect(jpeg('garage').active).toBe(true);
  }
  visible('garage', 'yard');
  expect(streams()).toHaveLength(1);
  expect(stream('yard').via).toBe(plan[0]);
  expect(jpeg('garage').active).toBe(true);
  await act(async () => press('camera-garage'));
  expect(
    Navigation.showModal.mock.lastCall[0].component.passProps.prepared,
  ).toBe('jpeg');
  mockGet.mockResolvedValueOnce({cameras});
  await act(async () => press('nav-refresh'));
  expect(stream('garage').via).toBe(plan[0]);
});

test('navigation and app focus stop native previews without losing visible tiles', async () => {
  const nav = mockRegister.mock.calls.find(([, id]) => id === 'list')[0];
  visible('garage');
  const {via} = stream('garage');
  await act(async () => press('camera-garage'));
  expect(Navigation.showModal.mock.lastCall[0].component.passProps).toEqual({
    cameraName: 'garage',
    prepared: via,
  });
  act(() => nav.componentDidDisappear());
  expect(streams()).toHaveLength(0);
  act(() => nav.componentDidAppear());
  expect(streams()).toHaveLength(1);
  act(() => changeAppState('background'));
  expect(streams()).toHaveLength(0);
  act(() => changeAppState('active'));
  expect(streams()).toHaveLength(1);
});

test.each([
  ['ios', {prepare: false, mode: 'auto'}],
  ['ios', {mode: 'jpeg'}],
  ['android', {mode: 'webrtc'}],
])('%s with %j does not start a dashboard stream', async (platform, live) => {
  Platform.OS = platform;
  mockGet.mockResolvedValueOnce({cameras});
  await switchServer({...local, live});
  visible('garage', 'yard');
  expect(streams()).toHaveLength(0);
  expect(jpeg('garage').active).toBe(true);
  await act(async () =>
    press(platform === 'ios' ? 'camera-garage' : 'live-garage'),
  );
  expect(Navigation.showModal.mock.lastCall[0].component.passProps).toEqual({
    cameraName: 'garage',
    ...(platform === 'ios' ? {streamName: 'garage_sub'} : {}),
  });
});

test('iOS shows one gesture guide and a tap opens live video once while loading', async () => {
  const tile = button('camera-garage');
  expect(tile.type).toBe(Pressable);
  expect(tile.findByType(Image).props.source.uri).toContain(
    '/garage/latest.jpg',
  );
  expect(list().ListHeaderComponent.props.testID).toBe('camera-gesture-guide');
  for (const action of ['events', 'live', 'recordings']) {
    expect(
      screen.root.findAllByProps({testID: action + '-garage'}),
    ).toHaveLength(0);
  }
  await act(async () => {
    await Promise.all([press('camera-garage'), press('camera-garage')]);
  });
  expect(Navigation.showModal).toHaveBeenCalledTimes(1);
  expect(Navigation.showModal).toHaveBeenCalledWith({
    component: {
      name: 'CameraPreview',
      passProps: {cameraName: 'garage'},
      options: {
        modalPresentationStyle: 'fullScreen',
        layout: {orientation: ['portrait', 'landscape']},
      },
    },
  });
  expect(Navigation.push).not.toHaveBeenCalled();
  expect(logDiagnostic).toHaveBeenCalledWith('cameras.tap.live');
  await act(async () => press('title-garage'));
  expect(Navigation.push).toHaveBeenCalledWith('list', eventsRoute);
});

test('right opens events and left opens recordings, without a trailing tap', async () => {
  await swipe(80);
  await act(async () => press('camera-garage'));
  expect(Navigation.push).toHaveBeenCalledTimes(1);
  expect(Navigation.push).toHaveBeenLastCalledWith('list', eventsRoute);
  await swipe(-55);
  await act(async () => press('camera-garage'));
  expect(Navigation.push).toHaveBeenCalledTimes(2);
  expect(Navigation.push.mock.lastCall[1].component).toEqual({
    name: 'Recordings',
    passProps: {cameraName: 'garage'},
  });
  expect(Navigation.showModal).not.toHaveBeenCalled();
  gestures().onStartShouldSetResponderCapture(touch());
  expect(gestures().onMoveShouldSetResponderCapture(touch(3, 2))).toBe(false);
  await act(async () => press('camera-garage'));
  expect(Navigation.showModal).toHaveBeenCalledTimes(1);
});

test('vertical and diagonal drags stay with the list and short or cancelled swipes do nothing', async () => {
  const handlers = gestures();
  for (const point of [touch(5, 30), touch(45, 40), touch(60, 1, 2)]) {
    handlers.onStartShouldSetResponderCapture(touch());
    expect(handlers.onMoveShouldSetResponderCapture(point)).toBe(false);
    expect(handlers.onMoveShouldSetResponderCapture(touch(65, 1))).toBe(false);
    await act(async () => press('camera-garage'));
  }
  await swipe(22);
  handlers.onStartShouldSetResponderCapture(touch());
  expect(handlers.onMoveShouldSetResponderCapture(touch(-50))).toBe(true);
  handlers.onResponderTerminate();
  handlers.onResponderRelease(touch(-65, 0, 0));
  expect(Navigation.showModal).not.toHaveBeenCalled();
  expect(Navigation.push).not.toHaveBeenCalled();
});

test('VoiceOver can activate the preview and both archive actions', async () => {
  const {accessibilityActions, accessibilityHint, onAccessibilityAction} =
    button('camera-garage').props;
  expect(accessibilityHint).toContain('Actions');
  expect(accessibilityActions.map(action => action.name)).toEqual([
    'activate',
    'events',
    'recordings',
  ]);
  for (const {name} of accessibilityActions) {
    await act(async () =>
      onAccessibilityAction({nativeEvent: {actionName: name}}),
    );
  }
  expect(Navigation.showModal).toHaveBeenCalledTimes(1);
  expect(
    Navigation.push.mock.calls.map(([, route]) => route.component.name),
  ).toEqual(['CameraEvents', 'Recordings']);
});

test('Android keeps the configured tap preference and explicit buttons', async () => {
  Platform.OS = 'android';
  const savePreference = actionWhenPressed =>
    act(async () => {
      store.dispatch(
        saveSettings({
          ...settings,
          cameras: {...settings.cameras, numColumns: 3, actionWhenPressed},
        }),
      );
    });
  await savePreference('events');
  expect(list().ListHeaderComponent).toBeNull();
  expect(gestures().onMoveShouldSetResponderCapture).toBeUndefined();
  await act(async () => press('camera-garage'));
  expect(Navigation.push).toHaveBeenCalledWith('list', eventsRoute);
  await savePreference('preview');
  await act(async () => press('camera-garage'));
  await act(async () => press('live-garage'));
  await act(async () => press('events-garage'));
  expect(Navigation.showModal).toHaveBeenCalledTimes(2);
  expect(Navigation.push).toHaveBeenCalledTimes(2);
});

test('fetches the last event on demand and supports a label shortcut', async () => {
  expect(mockGet).toHaveBeenCalledTimes(1);
  mockGet.mockResolvedValueOnce([]);
  await act(async () => press('details-garage'));
  expect(mockGet).toHaveBeenLastCalledWith(server, 'events', {
    queryParams: {cameras: 'garage', limit: '1', include_thumbnails: '0'},
  });
  const label = screen.root
    .findAllByType(Pressable)
    .find(node => node.props.children?.props?.children === 'person');
  await act(async () => label.props.onPress());
  expect(store.getState().events.filters.labels).toEqual(['person']);
  expect(Navigation.push).toHaveBeenCalledWith('list', eventsRoute);
});

test('an empty server offers settings again after initial setup is dismissed', async () => {
  await act(async () => {
    store.dispatch(saveSettings(initialSettings));
  });
  expect(Navigation.showModal).toHaveBeenCalledTimes(1);
  expect(list().ListHeaderComponent).toBeNull();
  await act(async () => screen.root.findByType(ActionButton).props.onPress());
  expect(Navigation.showModal).toHaveBeenCalledTimes(2);
  expect(Navigation.showModal.mock.lastCall[0].component.name).toBe('Settings');
  expect(mockGet).toHaveBeenCalledTimes(1);
});

test('a failed configuration request can be retried', async () => {
  mockGet.mockRejectedValueOnce(new Error('offline'));
  await act(async () => press('nav-refresh'));
  expect(logDiagnostic).toHaveBeenCalledWith('cameras.load.error', {}, 'error');
  mockGet.mockResolvedValueOnce({cameras: {yard: {}}});
  await act(async () => screen.root.findByType(ActionButton).props.onPress());
  await act(async () => press('title-yard'));
  expect(
    Navigation.push.mock.lastCall[1].component.passProps.cameraNames,
  ).toEqual(['yard']);
});

test('stops refreshing frames while covered or backgrounded', () => {
  jest.useFakeTimers();
  const nav = mockRegister.mock.calls.find(([, id]) => id === 'list')[0];
  const frame = () => button('camera-garage').findByType(Image).props;
  const initial = frame().source.uri;
  act(() => frame().onLoad());
  act(() => nav.componentDidDisappear());
  act(() => jest.advanceTimersByTime(15000));
  expect(frame().source.uri).toBe(initial);
  act(() => nav.componentDidAppear());
  const resumed = frame().source.uri;
  expect(resumed).not.toBe(initial);
  act(() => frame().onLoad());
  act(() => changeAppState('background'));
  act(() => jest.advanceTimersByTime(15000));
  expect(frame().source.uri).toBe(resumed);
  act(() => changeAppState('active'));
  const foreground = frame().source.uri;
  expect(foreground).not.toBe(resumed);
  act(() => frame().onLoad());
  act(() => jest.advanceTimersByTime(10000));
  expect(frame().source.uri).not.toBe(foreground);
});
