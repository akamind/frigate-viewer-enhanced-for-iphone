/* eslint-env jest */
import {hasRecording, rangeError, recentRange, splitRange} from './range';

const end = Date.parse('2025-01-02T00:03:00-03:00') / 1000;

test.each([5, 15, 30, 60])(
  'last %i minutes use local picker precision and integer Unix seconds',
  minutes => {
    const range = recentRange(minutes, end * 1000 + 59999);
    expect(range).toEqual({start: end - minutes * 60, end});
    expect(splitRange(range)).toHaveLength(minutes / 5);
  },
);

test('partial last blocks stay within the requested interval', () => {
  expect(splitRange({start: end - 660, end})).toEqual([
    {start: end - 660, end: end - 360},
    {start: end - 360, end: end - 60},
    {start: end - 60, end},
  ]);
});

test('a full 24 hours includes every second once across a clock change', () => {
  const start = Date.parse('2025-03-09T00:30:00-05:00') / 1000;
  const finish = Date.parse('2025-03-10T01:30:00-04:00') / 1000;
  const parts = splitRange({start, end: finish});
  expect(parts).toHaveLength(288);
  expect(parts[0].start).toBe(start);
  expect(parts[287].end).toBe(finish);
  expect(
    parts.every(
      ({start: s, end: e}, i) => s === start + i * 300 && e - s === 300,
    ),
  ).toBe(true);
});

test('invalid, reversed, future, and oversized periods cannot produce clips', () => {
  expect(rangeError({start: end, end: end + 1}, end * 1000)).toBe('future');
  expect(rangeError({start: end + 1, end}, end * 1000)).toBe('future');
  expect(rangeError({start: end - 86400, end})).toBeUndefined();
  for (const [start, error] of [
    [NaN, 'invalid'],
    [0, 'invalid'],
    [end - 0.5, 'invalid'],
    [end, 'order'],
    [end + 60, 'order'],
    [end - 86401, 'tooLong'],
  ]) {
    expect(rangeError({start, end})).toBe(error);
    expect(splitRange({start, end})).toEqual([]);
  }
});

test('only a positive overlap with a valid recording confirms availability', () => {
  const range = {start: 1200, end: 1500};
  const overlaps = (start_time, end_time) =>
    hasRecording(range, [{start_time, end_time}]);
  expect(overlaps(1100, 1200)).toBe(false);
  expect(overlaps(1500, 1510)).toBe(false);
  expect(overlaps(1300, 1250)).toBe(false);
  expect(overlaps(1200, NaN)).toBe(false);
  expect(hasRecording(range, [null, {}])).toBe(false);
  expect(overlaps(1199, 1200.1)).toBe(true);
  expect(overlaps(1499.9, 1501)).toBe(true);
  expect(overlaps(1000, 1800)).toBe(true);
});
