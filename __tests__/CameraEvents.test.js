/* eslint-env jest */
import React from 'react';
import {FlatList} from 'react-native';
import {act, create} from 'react-test-renderer';
import {IntlProvider} from 'react-intl';
import {Navigation} from 'react-native-navigation';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import {eventsStore, setFiltersRetained} from '../store/events';
import {initialSettings, saveSettings, settingsStore} from '../store/settings';
import {LoadError} from '../components/Screen';
import {CameraEvents} from '../views/camera-events/CameraEvents';
import {PAGE_SIZE} from '../views/camera-events/eventPager';

jest.mock('react-native-navigation', () => ({
  OptionsModalPresentationStyle: {fullScreen: 'fullScreen'},
  Navigation: {
    events: () => ({
      registerComponentListener: () => ({remove: jest.fn()}),
    }),
    mergeOptions: jest.fn(),
    showModal: jest.fn(),
    updateProps: jest.fn(),
  },
}));
jest.mock('react-native-gesture-handler', () => ({RefreshControl: 'Refresh'}));
jest.mock('@react-native-firebase/crashlytics', () => () => ({log: jest.fn()}));
jest.mock('../views/settings/useNoServer', () => ({useNoServer: jest.fn()}));
jest.mock('../views/camera-events/CameraEvent', () => ({CameraEvent: 'Row'}));
jest.mock('../views/camera-events/Share', () => ({Share: 'Share'}));
jest.mock('../store/store', () => {
  const {useDispatch, useSelector} = require('react-redux');
  return {useAppDispatch: useDispatch, useAppSelector: useSelector};
});
const mockGet = jest.fn();
jest.mock('../helpers/rest', () => ({useRest: () => ({get: mockGet})}));

const page = Array.from({length: PAGE_SIZE}, (_, index) => ({
  id: String(index),
  start_time: PAGE_SIZE - index + 0.25,
}));
const favorite = {id: 'favorite', start_time: 300};
let screen;
let store;
const list = () => screen.root.findByType(FlatList).props;
const retry = () => screen.root.findByType(LoadError).props.retry();
const lastQuery = () => mockGet.mock.lastCall[2].queryParams;

beforeEach(async () => {
  mockGet.mockReset().mockResolvedValueOnce(page);
  store = configureStore({
    reducer: {events: eventsStore.reducer, settings: settingsStore.reducer},
  });
  store.dispatch(
    saveSettings({...initialSettings, servers: [{host: 'camera.test'}]}),
  );
  await act(async () => {
    screen = create(
      <Provider store={store}>
        <IntlProvider locale="en">
          <CameraEvents componentId="events" />
        </IntlProvider>
      </Provider>,
    );
  });
});

afterEach(() => act(() => screen.unmount()));

test('iOS presents the loading view before enabling clip playback', async () => {
  const event = {...page[0], has_clip: true};
  let presented;
  Navigation.showModal.mockReturnValueOnce(
    new Promise(resolve => {
      presented = resolve;
    }),
  );
  const row = list().renderItem({item: event});
  Navigation.updateProps.mockClear();
  act(() => row.props.onEventPress(event));
  const {component} = Navigation.showModal.mock.lastCall[0];
  expect(component.options.animations.showModal.enter.waitForRender).toBe(true);
  expect(component.options.modalPresentationStyle).toBe('fullScreen');
  expect(component.options.layout.orientation).toEqual([
    'portrait',
    'landscape',
  ]);
  expect(component.passProps).toEqual({event, appeared: false});
  expect(Navigation.updateProps).not.toHaveBeenCalled();
  await act(async () => presented('clip-modal'));
  expect(Navigation.updateProps).toHaveBeenCalledWith('clip-modal', {
    event,
    appeared: true,
  });
});

test('switching filters discards a pending page from the old list', async () => {
  expect(list().data).toEqual(page);
  expect(lastQuery().before).toBeUndefined();
  let finishOldPage;
  mockGet.mockReturnValueOnce(
    new Promise(resolve => {
      finishOldPage = resolve;
    }),
  );
  act(() => {
    list().onEndReached();
    list().onEndReached();
  });
  expect(mockGet).toHaveBeenCalledTimes(2);
  expect(lastQuery().before).toBe('1.25');

  mockGet.mockResolvedValueOnce([favorite]);
  await act(async () => {
    store.dispatch(setFiltersRetained(true));
  });
  expect(lastQuery().favorites).toBe('1');
  expect(lastQuery().before).toBeUndefined();
  expect(list().data).toEqual([favorite]);
  await act(async () => finishOldPage([{id: 'old', start_time: 1}]));
  expect(list().data).toEqual([favorite]);
});

test('retrying a failed refresh replaces the previous rows', async () => {
  mockGet.mockRejectedValueOnce(new Error('offline'));
  await act(async () => list().refreshControl.props.onRefresh());
  expect(list().data).toEqual(page);
  expect(list().refreshControl.props.refreshing).toBe(false);
  expect(list().onEndReached).toBeUndefined();

  mockGet.mockResolvedValueOnce([favorite, page[0]]);
  await act(retry);
  expect(lastQuery().before).toBeUndefined();
  expect(list().data).toEqual([favorite, page[0]]);
  expect(list().ListFooterComponent).toBeNull();
});

test('retrying the next page preserves the cursor and rows', async () => {
  mockGet.mockRejectedValueOnce(new Error('offline'));
  await act(async () => list().onEndReached());
  const older = {id: 'older', start_time: 1};
  mockGet.mockResolvedValueOnce([older]);
  await act(retry);
  expect(lastQuery().before).toBe('1.25');
  expect(list().data).toEqual([...page, older]);
});
