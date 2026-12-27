/* eslint-env jest */
import {latestRecording, recordedRange} from './archive';

const server = {host: 'nvr.local'};
const camera = 'Portão / rua';
const path = 'Port%C3%A3o%20%2F%20rua/recordings';
const segment = (start_time, end_time) => ({start_time, end_time});
const get = jest.fn();
const latest = (current = () => true) =>
  latestRecording(get, server, camera, current);
const hour = Date.UTC(2024, 1, 29, 13) / 1000;
const summary = [
  {day: '2024-02-28', hours: [{hour: '23'}]},
  {day: '2024-03-01', hours: [{hour: '19', sub_only: true}]},
  {
    day: '2024-02-29',
    hours: [{hour: '09'}, {hour: 13, events: 0}, {hour: '11'}],
  },
];
const invalid = [
  null,
  {},
  segment(NaN, 180),
  segment(120, Infinity),
  segment(120, 120),
  segment(128, 121),
  segment(-1, 120),
  segment(120, 1e30),
];

beforeEach(() => get.mockReset());

test('manual playback rounds outwards and trims only the empty edges', () => {
  const range = {start: 100, end: 400};
  expect(
    recordedRange(range, [
      segment(290, 320.05),
      segment(116.9, 149),
      ...invalid,
    ]),
  ).toEqual({
    start: 116,
    end: 321,
  });
  expect(recordedRange(range, [segment(90, 140), segment(390, 420)])).toEqual(
    range,
  );
  expect(
    recordedRange(range, [segment(98, 100), segment(400, 408), ...invalid]),
  ).toBeUndefined();
  expect(recordedRange(range, null)).toBeUndefined();
  expect(
    recordedRange({start: 400, end: 100}, [segment(90, 420)]),
  ).toBeUndefined();
});

test('the server clock, not the device clock or event list, determines the latest footage', async () => {
  const future = Date.UTC(2099, 11, 31, 23, 25) / 1000;
  get.mockResolvedValueOnce([
    segment(future + 20.05, future + 30.4),
    segment(future + 10, future + 20),
    segment(future - 40, future - 1),
    segment(future, future + 10),
    segment(future + 22, future + 25),
    ...invalid,
  ]);
  await expect(latest()).resolves.toEqual({start: future, end: future + 31});
  expect(get.mock.calls).toEqual([[server, path]]);
});

test('a long uninterrupted run ends at the newest segment and never exceeds 300 seconds', async () => {
  get.mockResolvedValueOnce([segment(900, 1280.1), segment(1280.1, 1290.3)]);
  await expect(latest()).resolves.toEqual({start: 991, end: 1291});
});

test('a short final run does not borrow video across a gap', async () => {
  get.mockResolvedValueOnce([segment(900, 1100), segment(1101, 1105)]);
  await expect(latest()).resolves.toEqual({start: 1101, end: 1105});
});

test.each(['empty', 'unavailable'])(
  'an %s last hour falls back to the latest valid UTC hour',
  async state => {
    if (state === 'empty') {
      get.mockResolvedValueOnce([]);
    } else {
      get.mockRejectedValueOnce(new Error('HTTP 422'));
    }
    get
      .mockResolvedValueOnce([
        null,
        ...summary,
        {day: '2025-02-29', hours: [{hour: 12}]},
        {day: '2025-03-31', hours: [{hour: '24'}, {hour: -1}, null]},
      ])
      .mockResolvedValueOnce([
        segment(hour - 10, hour),
        segment(hour + 3599.1, hour + 3607.2),
        segment(hour + 3600, hour + 3610),
      ]);
    await expect(latest()).resolves.toEqual({
      start: hour + 3599,
      end: hour + 3608,
    });
    expect(get.mock.calls).toEqual([
      [server, path],
      [server, path + '/summary', {queryParams: {timezone: 'UTC'}}],
      [
        server,
        path,
        {queryParams: {after: String(hour), before: String(hour + 3600)}},
      ],
    ]);
  },
);

test('substream-only hours cannot supply verified main stream segments', async () => {
  get.mockResolvedValueOnce([]).mockResolvedValueOnce([summary[1]]);
  await expect(latest()).resolves.toBeNull();
  expect(get).toHaveBeenCalledTimes(2);
});

test('an empty listing remains usable on older versions without summary support', async () => {
  get.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('HTTP 404'));
  await expect(latest()).resolves.toBeNull();
});

test('a summary alone never proves that a video segment still exists', async () => {
  get
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce(summary)
    .mockResolvedValueOnce([]);
  await expect(latest()).resolves.toBeNull();
});

test('unavailable or malformed responses are distinct from an empty archive', async () => {
  get
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('HTTP 404'));
  await expect(latest()).rejects.toThrow();
  get.mockResolvedValueOnce([]).mockResolvedValueOnce({});
  await expect(latest()).rejects.toThrow();
  get
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce(summary)
    .mockRejectedValueOnce(new Error('offline'));
  await expect(latest()).rejects.toThrow();
  get.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
  await expect(latest()).resolves.toBeNull();
});

test.each([0, 1, 2, 3])(
  'a cancelled search stops after %i calls',
  async count => {
    get
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(summary)
      .mockResolvedValueOnce([segment(hour, hour + 11)]);
    await expect(
      latest(() => get.mock.calls.length < count),
    ).resolves.toBeNull();
    expect(get).toHaveBeenCalledTimes(count);
  },
);
