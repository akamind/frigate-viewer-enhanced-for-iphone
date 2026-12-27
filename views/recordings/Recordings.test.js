/* eslint-env jest */
import React from 'react';
import {FlatList, Text} from 'react-native';
import {IntlProvider} from 'react-intl';
import {act, create} from 'react-test-renderer';
import pt from '../../i18n/pt';
import {openRecording, openRecordedEvent} from './openRecording';
import {Recordings} from './Recordings';

jest.mock('react-native-navigation', () => ({
  Navigation: {mergeOptions: jest.fn()},
}));
jest.mock('react-native/Libraries/ReactNative/requireNativeComponent', () => ({
  __esModule: true,
  default: name => name,
}));
const mockServer = {host: 'test.local'};
const mockGet = jest.fn();
jest.mock('../../helpers/rest', () => ({useRest: () => ({get: mockGet})}));
jest.mock('./openRecording', () => ({
  openRecording: jest.fn(),
  openRecordedEvent: jest.fn(),
}));
jest.mock('../../store/store', () => ({
  useAppSelector: select =>
    select({
      settings: {
        v1: {
          servers: [mockServer],
          locale: {region: 'pt_BR'},
          app: {colorScheme: 'dark'},
        },
      },
    }),
}));

const camera = 'Entrada / rua';
const end = Date.parse('2025-05-01T12:30:00-03:00') / 1000;
let screen;
const control = id =>
  screen.root.findByProps({testID: 'recording-' + id}).props;
const tap = id => act(async () => control(id).onPress());
const edit = (field, seconds) =>
  act(() => control(field).onDateChange({nativeEvent: {seconds}}));
const parts = () => screen.root.findByType(FlatList).props.data;
const statuses = () =>
  screen.root.findAllByType(Text).map(node => node.props.children);
async function mount() {
  await act(async () => {
    screen = create(
      <IntlProvider locale="pt" messages={pt}>
        <Recordings componentId="test" cameraName={camera} />
      </IntlProvider>,
    );
  });
}
beforeEach(async () => {
  jest.spyOn(Date, 'now').mockReturnValue(end * 1000 + 45678);
  mockGet
    .mockReset()
    .mockResolvedValueOnce([{start_time: end - 535.7, end_time: end - 515.3}])
    .mockResolvedValue([]);
  openRecording.mockClear();
  openRecordedEvent.mockClear();
  await mount();
  mockGet.mockClear();
});
afterEach(() => {
  act(() => screen.unmount());
  jest.restoreAllMocks();
});

test('the five-minute action uses exact picker boundaries without needing metadata', async () => {
  expect(control('start')).toMatchObject({
    region: 'pt_BR',
    dark: true,
    timestamp: (end - 300) * 1000,
  });
  expect(control('end').timestamp).toBe(end * 1000);
  mockGet.mockRejectedValueOnce(new Error('Metadata not supported'));
  await tap('quick-5');
  expect(openRecording).toHaveBeenCalledWith(camera, end - 300, end);
  expect(mockGet).toHaveBeenCalledTimes(1);
});

test('failed metadata never blocks choosing another five-minute clip', async () => {
  mockGet.mockRejectedValueOnce(new Error('offline'));
  await tap('quick-15');
  expect(mockGet).toHaveBeenCalledWith(
    mockServer,
    'Entrada%20%2F%20rua/recordings',
    {
      queryParams: {after: String(end - 900), before: String(end)},
    },
  );
  expect(parts()).toHaveLength(3);
  expect(statuses()).toContain(' · Sem confirmação');
  await tap('part-0');
  await tap('part-2');
  expect(openRecording.mock.calls).toEqual([
    [camera, end - 900, end - 600],
    [camera, end - 300, end],
  ]);
});

test('edits clear previous results and prevent invalid or oversized requests', async () => {
  await tap('quick-30');
  edit('start', end);
  expect(control('search').disabled).toBe(true);
  expect(parts()).toHaveLength(0);
  edit('start', end - 86460);
  expect(control('search').disabled).toBe(true);
  edit('start', end - 86400);
  expect(control('search').disabled).toBe(false);
  await tap('search');
  expect(parts()).toHaveLength(288);
  expect(mockGet).toHaveBeenCalledTimes(1);
});

test('a late response cannot mark a different interval as available', async () => {
  let finish;
  mockGet.mockReturnValueOnce(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  act(() => {
    control('quick-60').onPress();
  });
  mockGet.mockRejectedValueOnce(new Error('offline'));
  await tap('quick-15');
  await act(async () => finish([{start_time: end - 1800, end_time: end}]));
  expect(statuses()).toContain(' · Sem confirmação');
  expect(statuses()).not.toContain(' · Com gravação');
});

test('confirmed and unconfirmed custom intervals both allow playback', async () => {
  mockGet.mockResolvedValueOnce([{start_time: end - 60, end_time: end}]);
  edit('start', end - 360);
  await tap('search');
  expect(statuses()).toContain(' · Com gravação');
  expect(statuses()).toContain(' · Sem vídeo na lista');
  await tap('part-1');
  expect(openRecording).toHaveBeenCalledWith(camera, end - 60, end);
});

test('the latest recording uses the last saved seconds supplied by Frigate', async () => {
  await tap('latest');
  expect(openRecording).toHaveBeenCalledWith(camera, end - 536, end - 515);
  expect(openRecordedEvent).not.toHaveBeenCalled();
});
test('an empty five minute window offers a direct attempt without starting a failing download', async () => {
  await tap('quick-5');
  expect(openRecording).not.toHaveBeenCalled();
  expect(control('empty')).toBeDefined();
  await tap('direct');
  expect(openRecording).toHaveBeenCalledWith(camera, end - 300, end);
});
test('partial recordings skip the gaps at the edges of the time range', async () => {
  mockGet.mockResolvedValueOnce([
    {start_time: end - 110.9, end_time: end - 75.8},
  ]);
  await tap('quick-5');
  expect(openRecording).toHaveBeenCalledWith(camera, end - 111, end - 75);
});
test('an event can only play via the separate event shortcut, never as a replacement', async () => {
  act(() => screen.unmount());
  const event = {id: 'sample', camera, start_time: end - 1500, has_clip: true};
  mockGet
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([event]);
  await mount();
  await tap('quick-15');
  expect(openRecording).not.toHaveBeenCalled();
  expect(openRecordedEvent).not.toHaveBeenCalled();
  await tap('event');
  expect(openRecordedEvent).toHaveBeenCalledWith(event);
});
test('changing the time cancels pending direct playback', async () => {
  let resolve;
  mockGet.mockReturnValueOnce(
    new Promise(done => {
      resolve = done;
    }),
  );
  act(() => {
    control('quick-5').onPress();
  });
  edit('start', end - 180);
  await act(async () => resolve([{start_time: end - 200, end_time: end}]));
  expect(openRecording).not.toHaveBeenCalled();
});
