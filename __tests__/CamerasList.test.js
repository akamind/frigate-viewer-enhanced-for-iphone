/* eslint-env jest */
import React from 'react';
import {AppState, Image, Pressable} from 'react-native';
import {act, create} from 'react-test-renderer';
import {IntlProvider} from 'react-intl';
import {Navigation} from 'react-native-navigation';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {eventsStore} from '../store/events';
import {initialSettings, saveSettings, settingsStore} from '../store/settings';
import {CamerasList} from '../views/cameras-list/CamerasList';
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
let store;
let screen;
const button = id => screen.root.findByProps({testID: id});
const press = id => button(id).props.onPress();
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
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('a tap on the camera opens its events only once, even during image loading', async () => {
  const tile = button('camera-garage');
  expect(tile.type).toBe(Pressable);
  expect(tile.findByType(Image).props.source.uri).toContain(
    '/garage/latest.jpg',
  );
  await act(async () => {
    await Promise.all([press('camera-garage'), press('camera-garage')]);
  });
  expect(Navigation.push).toHaveBeenCalledTimes(1);
  expect(Navigation.push).toHaveBeenCalledWith('list', eventsRoute);
  expect(Navigation.showModal).not.toHaveBeenCalled();
  expect(logDiagnostic).toHaveBeenCalledWith('cameras.tap.events');
  await act(async () => press('live-yard'));
  expect(Navigation.showModal.mock.lastCall[0].component.passProps).toEqual({
    cameraName: 'yard',
  });
});

test('only an explicit preview preference opens live view on a tile tap', async () => {
  const savePreference = async actionWhenPressed => {
    await act(async () => {
      store.dispatch(
        saveSettings({
          ...settings,
          cameras: {...settings.cameras, numColumns: 3, actionWhenPressed},
        }),
      );
    });
  };
  await savePreference('preview');
  await act(async () => press('camera-garage'));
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
  await act(async () => press('events-garage'));
  expect(Navigation.push).toHaveBeenCalledWith('list', eventsRoute);
  await savePreference(undefined);
  await act(async () => press('camera-garage'));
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
  await act(async () => press('camera-yard'));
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
