/* eslint-env jest */
import React from 'react';
import {act, create} from 'react-test-renderer';
import {livePlan, streamSource} from '../views/camera-preview/liveTransport';
import {NativeStream} from '../views/camera-preview/NativeStream';
import {loginToFrigate} from '../helpers/rest';
import {readDiagnostics} from '../helpers/diagnostics';

jest.mock('react-native/Libraries/ReactNative/requireNativeComponent', () => ({
  __esModule: true,
  default: name => name,
}));
jest.mock('../helpers/rest', () => ({
  ...jest.requireActual('../helpers/rest'),
  loginToFrigate: jest.fn().mockResolvedValue(undefined),
}));

const server = {
  protocol: 'https',
  host: 'camera.local',
  port: 8971,
  path: '/my instance/',
  auth: 'basic',
  credentials: {username: 'viewer', password: 'private'},
};
const plan = host => livePlan({...server, host}, 'auto', true);
const camera = 'driveway / side';
test('automatic probes RTSP only for local or explicitly configured hosts', () => {
  for (const host of [
    '10.0.0.1',
    '192.168.2.6',
    '127.0.0.1',
    '172.31.5.4',
    '[fd00::2]',
    '[::1]',
    'camera.local',
  ])
    expect(plan(host)).toEqual(['rtsp', 'webrtc', 'mse', 'jpeg']);
  for (const host of [
    '172.32.1.2',
    '10.0.0.1.example.org',
    '192.168.1.999',
    'cameras.example.com',
  ])
    expect(plan(host)).toEqual(['mse', 'webrtc', 'jpeg']);
  expect(
    livePlan(
      {...server, host: 'public.example', live: {rtspHost: 'nvr.example'}},
      'auto',
      true,
    )[0],
  ).toBe('rtsp');
  expect(livePlan(server, 'rtsp', false)).toEqual(['jpeg']);
  expect(livePlan(server, 'webrtc', true)).toEqual(['webrtc', 'jpeg']);
  expect(livePlan(server, 'rtsp', true)).toEqual(['rtsp', 'jpeg']);
  expect(livePlan(server, 'jpeg', true)).toEqual(['jpeg']);
});
test('RTSP never inherits HTTP port, path, authorization or embedded credentials', () => {
  expect(streamSource(server, camera, 'rtsp')).toEqual({
    uri: 'rtsp://camera.local:8554/driveway%20%2F%20side',
  });
  expect(
    streamSource(
      {...server, live: {rtspPort: 18554, rtspHost: '[::1]'}},
      'Entrada',
      'rtsp',
    ),
  ).toEqual({uri: 'rtsp://[::1]:18554/Entrada'});
  expect(
    streamSource({...server, host: 'user:pass@camera'}, camera, 'rtsp'),
  ).toBeUndefined();
  expect(
    streamSource({...server, live: {rtspPort: 65536}}, camera, 'rtsp'),
  ).toBeUndefined();
});
test('WebRTC keeps the server prefix, origin and Basic header separate from the camera name', () => {
  expect(streamSource(server, camera, 'webrtc')).toEqual({
    uri: 'wss://camera.local:8971/my%20instance/live/webrtc/api/ws?src=driveway%20%2F%20side',
    authorization: expect.stringMatching(/^Basic /),
  });
  expect(
    streamSource(
      {...server, protocol: 'http', path: '', port: 0, auth: 'none'},
      'side',
      'webrtc',
    ).uri,
  ).toBe('ws://camera.local/live/webrtc/api/ws?src=side');
});

let screen;
const frame = jest.fn(),
  fail = jest.fn();
const render = (via = 'rtsp', config = server) => {
  act(() => {
    screen = create(
      <NativeStream
        via={via}
        camera={camera}
        server={config}
        muted={true}
        onFrame={frame}
        onFail={fail}
      />,
    );
  });
};
const send = (state, extra = {}, type = 'FVRTSPView') =>
  act(() => {
    screen.root
      .findByType(type)
      .props.onStreamState({nativeEvent: {state, ...extra}});
  });
const advance = ms =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => {
  act(() => screen?.unmount());
  screen = undefined;
  jest.useRealTimers();
});
test('a stalled connection fails once and ignores late frames', () => {
  render();
  advance(6499);
  expect(fail).not.toHaveBeenCalled();
  advance(1);
  send('error');
  send('frame', {audio: true});
  expect(fail).toHaveBeenCalledTimes(1);
  expect(frame).not.toHaveBeenCalled();
});
test('real frame updates keep playback alive and only audio changes redraw controls', () => {
  render();
  send('frame');
  advance(6200);
  send('frame');
  advance(6400);
  send('frame', {audio: true});
  expect(frame.mock.calls).toEqual([[false], [true]]);
  advance(7999);
  expect(fail).not.toHaveBeenCalled();
  advance(1);
  expect(fail).toHaveBeenCalledTimes(1);
  expect(readDiagnostics().some(r => r.code === 'live.rtsp.timeout')).toBe(
    true,
  );
  expect(JSON.stringify(readDiagnostics())).not.toMatch(
    /camera\.local|driveway|private|Basic/,
  );
});
test('WebRTC renews a Frigate session only once after 401', async () => {
  render('webrtc', {...server, auth: 'frigate'});
  const expired = () => send('error', {status: 401}, 'FVWebRTCView');
  await act(async () => {
    expired();
    expired();
  });
  expect(loginToFrigate).toHaveBeenCalledTimes(1);
  expect(fail).not.toHaveBeenCalled();
  expired();
  expect(fail).toHaveBeenCalledTimes(1);
  expect(loginToFrigate).toHaveBeenCalledTimes(1);
});
test('a detached stream cannot activate another transport', () => {
  render('webrtc');
  const stale = screen.root.findByType('FVWebRTCView').props.onStreamState;
  act(() => screen.unmount());
  stale({nativeEvent: {state: 'ended'}});
  advance(50000);
  expect(fail).not.toHaveBeenCalled();
});

test('MSE goes through the configured HTTPS prefix with an encoded stream name', () => {
  expect(livePlan(server, 'mse', true)).toEqual(['mse', 'jpeg']);
  expect(streamSource(server, camera, 'mse')).toEqual({
    uri: 'wss://camera.local:8971/my%20instance/live/mse/api/ws?src=driveway%20%2F%20side',
    authorization: expect.stringMatching(/^Basic /),
  });
});

test('a prepared connection can provide a frame and audio immediately on adoption', () => {
  render('mse');
  send('socket', {}, 'FVWebRTCView');
  send('negotiated', {}, 'FVWebRTCView');
  expect(frame).not.toHaveBeenCalled();
  send('reused', {audio: true}, 'FVWebRTCView');
  expect(frame).toHaveBeenCalledWith(true);
  expect(readDiagnostics().map(r => r.code)).toEqual(
    expect.arrayContaining([
      'live.mse.socket',
      'live.mse.negotiated',
      'live.mse.reused',
    ]),
  );
  advance(7999);
  expect(fail).not.toHaveBeenCalled();
  send('frame', {audio: true}, 'FVWebRTCView');
  expect(frame).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(readDiagnostics())).not.toMatch(
    /camera\.local|driveway|private|Basic/,
  );
});

test('a WebKit version without MSE moves on immediately and only once', () => {
  render('mse');
  send('unsupported', {}, 'FVWebRTCView');
  expect(fail).toHaveBeenCalledTimes(1);
  advance(20000);
  expect(fail).toHaveBeenCalledTimes(1);
});

const web = () => screen.root.findByType('FVWebRTCView');
const webEvent = (state, extra) => send(state, extra, 'FVWebRTCView');

test('MSE retries the original media after negotiation and ignores the old view', () => {
  render('mse');
  const first = web();
  const {onStreamState, uri, authorization} = first.props;
  webEvent('socket');
  webEvent('negotiated');
  advance(260);
  webEvent('error', {status: 0});
  advance(349);
  expect(web()).toBe(first);
  advance(1);
  expect(web()).not.toBe(first);
  expect(web().props).toMatchObject({uri, authorization, muted: true});
  expect(readDiagnostics()).toContainEqual(
    expect.objectContaining({
      code: 'live.mse.retry',
      metrics: {attempt: 2, elapsedMs: 260},
    }),
  );
  act(() => onStreamState({nativeEvent: {state: 'error'}}));
  webEvent('negotiated');
  webEvent('frame', {audio: true});
  expect(frame).toHaveBeenCalledWith(true);
  expect(fail).not.toHaveBeenCalled();
});

test('a second negotiated MSE failure falls back exactly once', () => {
  render('mse');
  for (let i = 0; i < 2; i++) {
    webEvent('negotiated');
    webEvent('error', {status: 0});
    advance(350);
  }
  advance(20000);
  expect(fail).toHaveBeenCalledTimes(1);
});

test.each([
  ['mse', 'socket', 0],
  ['mse', 'negotiated', 401],
  ['mse', 'negotiated', 403],
  ['mse', 'negotiated', 502],
  ['mse', 'frame', 0],
  ['webrtc', 'negotiated', 0],
])('%s skips media retry after %s with status %i', (via, phase, status) => {
  render(via);
  if (phase === 'frame') webEvent('negotiated');
  webEvent(phase);
  webEvent('error', {status});
  expect(fail).toHaveBeenCalledTimes(1);
  expect(loginToFrigate).not.toHaveBeenCalled();
});

test('unmounting cancels a scheduled MSE retry', () => {
  render('mse');
  webEvent('negotiated');
  webEvent('error', {status: 0});
  const logs = readDiagnostics();
  act(() => screen.unmount());
  advance(20000);
  expect(readDiagnostics()).toBe(logs);
  expect(fail).not.toHaveBeenCalled();
});
