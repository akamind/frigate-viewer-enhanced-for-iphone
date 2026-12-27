/* eslint-env jest */
import React from 'react';
import {AppState} from 'react-native';
import {act, create} from 'react-test-renderer';
import {Navigation} from 'react-native-navigation';
import RNFetchBlob from 'rn-fetch-blob';
import RNShare from 'react-native-share';
import {loginToFrigate} from '../helpers/rest';
import {CameraPreview} from '../views/camera-preview/CameraPreview';
import {Share} from '../views/camera-events/Share';

jest.mock('@ant-design/icons-react-native', () => ({IconOutline: 'Icon'}));
jest.mock('../components/ZoomableImage', () => ({ZoomableImage: 'Preview'}));
jest.mock('../helpers/locale', () => ({
  makeMessages: (_, messages) => messages,
}));
jest.mock('react-intl', () => ({
  useIntl: () => ({formatMessage: text => text}),
}));
jest.mock('../helpers/rest', () => ({
  authorizationHeader: () => ({}),
  buildServerApiUrl: () => 'https://camera.test/api',
  loginToFrigate: jest.fn().mockResolvedValue(),
}));
jest.mock('../store/store', () => {
  const server = {auth: 'frigate'};
  return {useAppSelector: () => server};
});
jest.mock('../store/settings', () => ({}));
jest.mock('react-native-navigation', () => ({
  Navigation: {
    events: jest.fn(),
    mergeOptions: jest.fn(),
    dismissModal: jest.fn().mockResolvedValue(),
  },
}));
jest.mock('react-native-share', () => ({
  open: jest.fn().mockResolvedValue({}),
}));
jest.mock('rn-fetch-blob', () => ({
  fs: {
    dirs: {CacheDir: '/cache'},
    stat: jest.fn().mockResolvedValue({size: 200}),
    slice: jest.fn().mockResolvedValue(),
    readFile: jest.fn().mockResolvedValue('/9j/4AAQSkY='),
    unlink: jest.fn().mockResolvedValue(),
  },
  config: jest.fn(),
}));

let screen, status, appState, visibility, download;
const frame = () => screen.root.findByType('Preview').props;
const press = testID => screen.root.findByProps({testID}).props.onPress();
const advance = ms =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });
const dismiss = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  status = 200;
  AppState.addEventListener.mockImplementation((_, callback) => {
    appState = callback;
    return {remove: jest.fn()};
  });
  Navigation.events.mockReturnValue({
    registerComponentListener: listener => {
      visibility = listener;
      return {remove: jest.fn()};
    },
  });
  RNFetchBlob.config.mockImplementation(({path}) => ({
    fetch: () => {
      download = status
        ? Promise.resolve({info: () => ({status}), path: () => path})
        : new Promise(() => {});
      download.progress = () => download;
      download.cancel = jest.fn();
      return download;
    },
  }));
});

afterEach(() => {
  act(() => screen?.unmount());
  jest.useRealTimers();
});

function preview() {
  act(() => {
    screen = create(
      <CameraPreview componentId="camera" cameraName="front door" />,
    );
  });
  act(() => appState('active'));
}

test('live preview requests one frame at a time and stops when hidden', async () => {
  preview();
  const first = frame();
  expect(first.source.uri).toContain('/front%20door/latest.jpg');
  advance(10000);
  expect(frame().source.uri).toBe(first.source.uri);
  act(() => first.onLoad());
  advance(249);
  expect(frame().source.uri).toBe(first.source.uri);
  advance(1);
  expect(frame().source.uri).not.toBe(first.source.uri);
  act(() => appState('background'));
  advance(180000);
  expect(screen.root.findAllByType('Preview')).toHaveLength(0);
  act(() => appState('active'));
  expect(frame().source.uri).not.toBe(first.source.uri);
  act(() => visibility.componentDidDisappear());
  expect(screen.root.findAllByType('Preview')).toHaveLength(0);
  act(() => visibility.componentDidAppear());
  expect(screen.root.findAllByType('Preview')).toHaveLength(1);
  await act(async () => press('live-close'));
  expect(Navigation.dismissModal).toHaveBeenCalledWith('camera');
});

test('a stalled frame allows retry and a 401 renews the session once', async () => {
  preview();
  advance(15000);
  act(() => press('live-retry'));
  const expired = () => frame().onError({nativeEvent: {responseCode: 401}});
  await act(async () => expired());
  await act(async () => expired());
  expect(loginToFrigate).toHaveBeenCalledTimes(1);
  expect(screen.root.findByProps({testID: 'live-retry'})).toBeDefined();
});

function picker() {
  const event = {
    id: 'id',
    camera: 'front',
    start_time: 1,
    has_snapshot: true,
    has_clip: true,
  };
  act(() => {
    screen = create(<Share event={event} onDismiss={dismiss} />);
  });
}

test('share rejects HTTP errors, then keeps the JPEG until the native sheet settles', async () => {
  picker();
  status = 403;
  await act(async () => press('share-snapshot'));
  expect(RNShare.open).not.toHaveBeenCalled();
  status = 200;
  let close;
  RNShare.open.mockReturnValueOnce(
    new Promise(resolve => {
      close = resolve;
    }),
  );
  await act(async () => press('share-retry'));
  const {path} = RNFetchBlob.config.mock.lastCall[0];
  expect(RNShare.open).toHaveBeenCalledWith(
    expect.objectContaining({url: 'file://' + path, type: 'image/jpeg'}),
  );
  expect(RNFetchBlob.fs.unlink).not.toHaveBeenCalledWith(path);
  await act(async () => close({}));
  expect(RNFetchBlob.fs.unlink).toHaveBeenCalledWith(path);
  expect(dismiss).toHaveBeenCalled();
});

test('rejects a disguised HTML page and cancels a stalled share', async () => {
  picker();
  RNFetchBlob.fs.readFile.mockResolvedValueOnce('PGh0bWw+');
  await act(async () => press('share-snapshot'));
  status = 0;
  act(() => press('share-retry'));
  advance(25000);
  expect(download.cancel).toHaveBeenCalled();
  expect(RNShare.open).not.toHaveBeenCalled();
});

test('a clip starts one native share even after a double tap', async () => {
  RNFetchBlob.fs.readFile.mockResolvedValueOnce('AAAAIGZ0eXA=');
  picker();
  await act(async () => {
    press('share-clip');
    press('share-clip');
  });
  expect(RNShare.open).toHaveBeenCalledTimes(1);
  expect(RNShare.open).toHaveBeenCalledWith(
    expect.objectContaining({type: 'video/mp4'}),
  );
});
