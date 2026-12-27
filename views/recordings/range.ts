export interface RecordingRange {
  start: number;
  end: number;
}

export interface Segment {
  start_time: number;
  end_time: number;
}

export const PART_SECONDS = 5 * 60;
export const AVAILABILITY_SECONDS = 60 * 60;

// Match the minute precision of the native picker, including across midnight.
export function recentRange(minutes: number, now = Date.now()): RecordingRange {
  const end = Math.floor(now / 60000) * 60;
  return {start: end - minutes * 60, end};
}

export function rangeError({start, end}: RecordingRange, now = Date.now()) {
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start <= 0
  ) {
    return 'invalid';
  }
  if (start * 1000 > now || end * 1000 > now) {
    return 'future';
  }
  if (end <= start) {
    return 'order';
  }
  if (end - start > 24 * 60 * 60) {
    return 'tooLong';
  }
}

export function splitRange(range: RecordingRange): RecordingRange[] {
  const parts: RecordingRange[] = [];
  if (rangeError(range)) {
    return parts;
  }
  for (let start = range.start; start < range.end; start += PART_SECONDS) {
    parts.push({start, end: Math.min(start + PART_SECONDS, range.end)});
  }
  return parts;
}

// A segment can straddle multiple parts. A boundary alone isn't playable.
export function hasRecording(
  {start, end}: RecordingRange,
  segments: Segment[],
) {
  return segments.some(
    segment =>
      Number.isFinite(segment?.start_time) &&
      Number.isFinite(segment?.end_time) &&
      segment.start_time < segment.end_time &&
      segment.start_time < end &&
      segment.end_time > start,
  );
}
