/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {Navigation} from 'react-native-navigation';
import RNFetchBlob from 'rn-fetch-blob';
import {loginToFrigate} from '../helpers/rest';
import {readDiagnostics, clearDiagnostics} from '../helpers/diagnostics';
import {CameraEventClip} from '../views/camera-event-clip/CameraEventClip';

jest.mock('@lunarr/vlc-player', () => 'VLCPlayer');
jest.mock('react-native-navigation', () => ({
  Navigation: {events: jest.fn(), dismissModal: jest.fn()},
}));
jest.mock('react-native-share', () => ({open: jest.fn()}));
jest.mock('@ant-design/icons-react-native', () => ({IconOutline: 'Icon'}));
jest.mock('@react-native-firebase/crashlytics', () => () => ({
  recordError: jest.fn(),
}));
jest.mock('react-intl', () => ({
  useIntl: () => ({
    formatMessage: msg => msg,
    formatDate: () => 'Jan 1',
    formatTime: () => '11:05',
  }),
}));
jest.mock('../helpers/locale', () => ({
  makeMessages: (_, messages) => messages,
  formatVideoTime: time => String(time),
}));
jest.mock('../helpers/rest', () => ({
  buildServerApiUrl: () => 'https://camera.test/api',
  loginToFrigate: jest.fn().mockResolvedValue(),
  authorizationHeader: () => ({}),
}));
jest.mock('../store/settings', () => ({}));
jest.mock('../store/store', () => {
  const server = {auth: 'frigate'};
  return {useAppSelector: () => server};
});
jest.mock('../components/ZoomableView', () => ({ZoomableView: 'Zoom'}));
jest.mock('../views/camera-event-clip/VideoHUD', () => ({VideoHUD: 'HUD'}));
jest.mock('rn-fetch-blob', () => ({
  fs: {
    dirs: {CacheDir: '/cache'},
    stat: jest.fn().mockResolvedValue({size: 1000}),
    slice: jest.fn().mockResolvedValue(),
    readFile: jest.fn().mockResolvedValue('AAAAIGZ0eXA='),
    unlink: jest.fn().mockResolvedValue(),
  },
  config: jest.fn(),
}));

const clip = appeared => (
  <CameraEventClip
    componentId="modal"
    event={{id: 'event', camera: 'Front', start_time: 123}}
    appeared={appeared}
  />
);

let screen, appear, task, fetched;
const responses = [];
const player = () => screen.root.findByType('VLCPlayer');
const control = testID => screen.root.findByProps({testID}).props;
const lastLog = () => readDiagnostics().slice(-1)[0].code;
const advance = ms =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });
const layout = (width = 640, height = 320) =>
  act(() => player().props.onLayout({nativeEvent: {layout: {width, height}}}));

async function renderClip(appeared = true) {
  await act(async () => {
    screen = create(clip(appeared));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  clearDiagnostics();
  responses.length = 0;
  Navigation.events.mockReturnValue({
    registerComponentListener: listener => {
      appear = listener.componentDidAppear;
      return {remove: jest.fn()};
    },
  });
  RNFetchBlob.config.mockImplementation(({path}) => ({
    fetch: (_, url) => {
      fetched = url;
      const status = responses.shift() ?? 200;
      task =
        status === 'pending'
          ? new Promise(() => {})
          : Promise.resolve({info: () => ({status}), path: () => path});
      task.cancel = jest.fn();
      task.progress = callback => {
        task.report = callback;
        return task;
      };
      return task;
    },
  }));
});

afterEach(() => {
  act(() => screen?.unmount());
  jest.useRealTimers();
});

test('iOS waits for presentation and a nonzero VLC layout', async () => {
  await renderClip(false);
  expect(RNFetchBlob.fs.stat).toHaveBeenCalled();
  expect(screen.root.findAllByType('VLCPlayer')).toHaveLength(0);
  act(() => screen.update(clip(true)));
  expect(screen.root.findAllByType('Zoom')).toHaveLength(0);
  expect(player().props.source.uri).toBeUndefined();
  layout(0, 320);
  layout(640, 0);
  expect(player().props.source.uri).toBeUndefined();
  layout();
  expect(player().props.source.uri).toMatch(/^\/cache\/.+\.mp4$/);
});

test('native appearance alone can unblock a late modal', async () => {
  await renderClip(false);
  act(() => appear());
  layout();
  expect(player().props.source.uri).toBeDefined();
});

test('a native error allows a fresh download and a new VLC layout', async () => {
  await renderClip();
  layout();
  const path = player().props.source.uri;
  act(() => player().props.onError());
  expect(screen.root.findAllByType('VLCPlayer')).toHaveLength(0);
  await act(async () => control('clip-retry').onPress());
  expect(RNFetchBlob.fs.unlink).toHaveBeenCalledWith(path);
  expect(player().props.source.uri).toBeUndefined();
  layout();
  expect(player().props.source.uri).toMatch(/^\/cache\/.+\.mp4$/);
  expect(player().props.source.uri).not.toBe(path);
});

test.each(['modal', 'layout', 'vlc'])(
  'reports a %s timeout and allows retry',
  async phase => {
    await renderClip(phase !== 'modal');
    if (phase === 'vlc') {
      layout();
    }
    advance(15000);
    expect(lastLog()).toBe('clip.' + phase + '.timeout');
    await act(async () => control('clip-retry').onPress());
    layout();
    expect(player().props.source.uri).toBeDefined();
  },
);

test('resets the download timeout only when bytes increase, even with unknown length', async () => {
  responses.push('pending');
  await renderClip();
  advance(20000);
  act(() => task.report('500', '-1'));
  advance(20000);
  act(() => task.report('500', '-1'));
  expect(task.cancel).not.toHaveBeenCalled();
  advance(5000);
  expect(task.cancel).toHaveBeenCalled();
  expect(lastLog()).toBe('clip.download.timeout');
  act(() => control('clip-close').onPress());
  expect(Navigation.dismissModal).toHaveBeenCalledWith('modal');
});

test.each([
  ['event clip', renderClip, 180000],
  ['archive recording', openArchive, 600000],
])(
  '%s downloads stop at their total deadline even with progress',
  async (_, open, deadline) => {
    responses.push('pending');
    await open();
    for (let elapsed = 20000; elapsed < deadline; elapsed += 20000) {
      advance(20000);
      act(() => task.report(elapsed, deadline));
    }
    advance(19999);
    expect(task.cancel).not.toHaveBeenCalled();
    advance(1);
    expect(task.cancel).toHaveBeenCalledTimes(1);
    expect(lastLog()).toBe('clip.download.timeout');
  },
);

test('archive downloads still stop after 25 seconds without progress', async () => {
  responses.push('pending');
  await openArchive();
  advance(20000);
  act(() => task.report(500, 1000));
  advance(24999);
  expect(task.cancel).not.toHaveBeenCalled();
  advance(1);
  expect(task.cancel).toHaveBeenCalledTimes(1);
  expect(lastLog()).toBe('clip.download.timeout');
});

test.each(['Playing', 'Paused'])(
  'does not time out after native %s',
  async type => {
    await renderClip();
    layout();
    act(() => player().props.onVideoStateChange({type}));
    advance(180000);
    expect(player().props.paused).toBe(type === 'Paused');
  },
);

test.each([200, 401])(
  'renews a Frigate login only once, second response %i',
  async status => {
    responses.push(401, status);
    await renderClip();
    expect(loginToFrigate).toHaveBeenCalledTimes(1);
    expect(RNFetchBlob.config).toHaveBeenCalledTimes(2);
    expect(screen.root.findAllByType('VLCPlayer')).toHaveLength(
      status === 200 ? 1 : 0,
    );
  },
);

test('rejects an HTML page disguised as a clip', async () => {
  RNFetchBlob.fs.readFile.mockResolvedValueOnce('PGh0bWw+');
  await renderClip();
  expect(lastLog()).toBe('clip.invalid');
  expect(screen.root.findAllByType('VLCPlayer')).toHaveLength(0);
});

test('scrubbing clamps to the track and preserves pause', async () => {
  await renderClip();
  layout();
  act(() => player().props.onProgress({currentTime: 5, duration: 24}));
  const toggle = () => control('clip-play-pause').onPress();
  const bar = () => control('clip-scrubber');
  const touch = locationX => ({nativeEvent: {locationX}});
  act(() => bar().onLayout({nativeEvent: {layout: {width: 120}}}));
  act(toggle);
  expect(player().props.paused).toBe(true);
  act(() => bar().onResponderGrant(touch(45)));
  act(() => bar().onResponderRelease(touch(200)));
  expect(bar().accessibilityValue.now).toBe(24);
  expect(player().props.paused).toBe(true);
  act(toggle);
  act(() => bar().onResponderGrant(touch(0)));
  expect(player().props.paused).toBe(true);
  act(() => bar().onResponderRelease(touch(60)));
  expect(bar().accessibilityValue.now).toBe(12);
  expect(player().props.paused).toBe(false);
});

async function openArchive() {
  await act(async () => {
    screen = create(
      <CameraEventClip
        componentId="archive"
        appeared={true}
        recording={{
          camera: 'Portão A',
          start_time: 1691234500,
          end_time: 1691234800,
        }}
      />,
    );
  });
}

test('archive playback uses exact seconds and a camera path without a detection ID', async () => {
  await openArchive();
  expect(fetched).toBe(
    'https://camera.test/api/Port%C3%A3o%20A/start/1691234500/end/1691234800/clip.mp4',
  );
  layout();
  expect(player().props.source.uri).toMatch(/^\/cache\/clip-.+\.mp4$/);
  expect(JSON.stringify(readDiagnostics())).not.toMatch(/Portão|16912345/);
});

test.each([400, 404])(
  'missing archive (%i) displays an interval message and permits a retry',
  async status => {
    responses.push(status, 200);
    await openArchive();
    expect(lastLog()).toBe('recording.empty');
    expect(screen.root.findAllByType('VLCPlayer')).toHaveLength(0);
    await act(async () => {
      control('clip-retry').onPress();
    });
    layout();
    expect(player().props.source.uri).toMatch(/\.mp4$/);
  },
);
