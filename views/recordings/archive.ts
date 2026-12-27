import type {useRest} from '../../helpers/rest';
import type {Server} from '../../store/settings';
import {PART_SECONDS, RecordingRange, Segment} from './range';

type SummaryDay = {
  day: string;
  hours: {hour: string | number; sub_only?: boolean}[];
};

// The summary uses four-digit years. This also rejects milliseconds passed as seconds.
const maxSeconds = Date.UTC(10000, 0, 1) / 1000;

function validSegment(segment: Segment) {
  return (
    Number.isFinite(segment?.start_time) &&
    Number.isFinite(segment?.end_time) &&
    segment.start_time >= 1 &&
    segment.end_time > segment.start_time &&
    segment.end_time < maxSeconds
  );
}

// A manually chosen clip can include several runs. Trim only its empty ends.
export function recordedRange(
  range: RecordingRange,
  segments: Segment[],
): RecordingRange | undefined {
  if (
    !Number.isSafeInteger(range?.start) ||
    !Number.isSafeInteger(range?.end) ||
    range.start <= 0 ||
    range.end <= range.start ||
    !Array.isArray(segments)
  ) {
    return;
  }
  let start = range.end;
  let end = range.start;
  for (const segment of segments) {
    if (
      validSegment(segment) &&
      segment.start_time < range.end &&
      segment.end_time > range.start
    ) {
      start = Math.min(start, segment.start_time);
      end = Math.max(end, segment.end_time);
    }
  }
  if (end > start) {
    return {
      start: Math.max(range.start, Math.floor(start)),
      end: Math.min(range.end, Math.ceil(end)),
    };
  }
}

// Frigate timestamps have fractions. Ignore subsecond jitter between files,
// but never bridge a full second of missing footage for the latest clip.
function lastRun(segments: Segment[], hour?: number): RecordingRange | null {
  if (!Array.isArray(segments)) {
    throw new Error('Invalid recording segments');
  }
  const sorted = segments
    .filter(validSegment)
    .sort((a, b) => a.start_time - b.start_time);
  let start = 0;
  let end = 0;
  for (const segment of sorted) {
    if (
      hour !== undefined &&
      (segment.end_time <= hour || segment.start_time >= hour + 3600)
    ) {
      continue;
    }
    if (segment.start_time - end >= 1) {
      start = segment.start_time;
    }
    end = Math.max(end, segment.end_time);
  }
  if (!end) {
    return null;
  }
  end = Math.ceil(end);
  return {start: Math.max(Math.floor(start), end - PART_SECONDS), end};
}

function latestHour(summary: SummaryDay[]): number | undefined {
  if (!Array.isArray(summary)) {
    throw new Error('Invalid recording summary');
  }
  let latest: number | undefined;
  for (const day of summary) {
    if (
      typeof day?.day !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(day.day) ||
      !Array.isArray(day.hours)
    ) {
      continue;
    }
    const midnight = Date.parse(day.day + 'T00:00:00Z');
    if (
      !Number.isFinite(midnight) ||
      midnight < 0 ||
      new Date(midnight).toISOString().slice(0, 10) !== day.day
    ) {
      continue;
    }
    for (const row of day.hours) {
      // /recordings lists only the main stream, even when the summary includes substreams.
      const hour = row?.hour;
      if (
        row?.sub_only ||
        (typeof hour !== 'number' && typeof hour !== 'string') ||
        !/^(?:[01]?\d|2[0-3])$/.test(String(hour))
      ) {
        continue;
      }
      const time = midnight / 1000 + Number(hour) * 3600;
      if (latest === undefined || time > latest) {
        latest = time;
      }
    }
  }
  return latest;
}

export async function latestRecording(
  get: ReturnType<typeof useRest>['get'],
  server: Server,
  camera: string,
  current: () => boolean,
): Promise<RecordingRange | null> {
  if (!current()) {
    return null;
  }
  if (!camera?.trim() || camera === '.' || camera === '..') {
    throw new Error('Invalid camera');
  }
  const endpoint = encodeURIComponent(camera) + '/recordings';
  let recentEmpty = false;
  try {
    // No bounds makes Frigate select the last hour using the server's own clock.
    const recent = await get<Segment[]>(server, endpoint);
    if (!current()) {
      return null;
    }
    const clip = lastRun(recent);
    if (clip) {
      return clip;
    }
    recentEmpty = true;
  } catch {
    // Some servers only accept explicit bounds. Try their hourly index.
  }
  if (!current()) {
    return null;
  }
  let summary: SummaryDay[];
  try {
    summary = await get<SummaryDay[]>(server, endpoint + '/summary', {
      queryParams: {timezone: 'UTC'},
    });
  } catch (error) {
    if (!current()) {
      return null;
    }
    // Older Frigate releases can list recent recordings but have no summary.
    if (
      recentEmpty &&
      error instanceof Error &&
      /^HTTP (404|405)$/.test(error.message)
    ) {
      return null;
    }
    throw new Error('Could not query recordings');
  }
  if (!current()) {
    return null;
  }
  const hour = latestHour(summary);
  if (hour === undefined) {
    return null;
  }
  const segments = await get<Segment[]>(server, endpoint, {
    queryParams: {after: String(hour), before: String(hour + 3600)},
  });
  return current() ? lastRun(segments, hour) : null;
}
