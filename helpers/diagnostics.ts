// Only fixed application event codes and numeric metrics go into the local log.
// Never accept an Error, URL, query, headers, config or a server response here.
const fields = [
  'status',
  'bytes',
  'elapsedMs',
  'count',
  'width',
  'height',
  'percent',
  'attempt',
] as const;
type Metrics = Partial<Record<(typeof fields)[number], number>>;
type Level = 'info' | 'warn' | 'error';
export interface Diagnostic {
  time: number;
  code: string;
  level: Level;
  metrics: Metrics;
}
interface Storage {
  read: () => Promise<string>;
  write: (contents: string) => Promise<unknown>;
}
const limit = 160;
let entries: Diagnostic[] = [];
let storage: Storage | undefined;
let pending: ReturnType<typeof setTimeout> | undefined;
let writes = Promise.resolve();
let generation = 0;
const listeners = new Set<() => void>();
// An allowlist also excludes hostnames that happen to look like event codes.
const known = new Set([
  'app.start',
  'app.memory.warning',
  'app.javascript.error',
  'app.javascript.fatal',
  'cameras.tap.live',
  'cameras.tap.events',
  'cameras.load',
  'cameras.load.error',
  'cameras.latest.error',
  'cameras.image.error',
  'cameras.navigation.error',
  'navigation.menu.error',
  'navigation.back.error',
  'settings.saved',
  'events.loaded',
  'events.page',
  'events.load.error',
  'events.photo.error',
  'events.thumbnail.error',
  'events.snapshot.error',
  'clip.open',
  'clip.presented',
  'clip.presentation.error',
  'clip.layout',
  'clip.layout.timeout',
  'clip.modal.timeout',
  'clip.vlc.started',
  'clip.vlc.error',
  'clip.vlc.timeout',
  'clip.share.error',
  'share.clip',
  'share.snapshot',
  'share.open.error',
  'cameras.tap.recordings',
  'recording.open',
  'recording.empty',
  'recording.latest',
  'recording.no_archive',
  'recording.segments',
  'recording.check_failed',
  'recording.event',
  'live.pip.open',
  'live.pip.started',
  'live.pip.stopped',
  'live.pip.error',
  'live.pip.unsupported',
  'live.mse.retry',
  'live.open',
  'live.fallback',
  'live.mute',
  'live.unmute',
  'live.login',
  'live.error',
  'live.timeout',
  'live.ready',
  'live.close.error',
  'system.load.error',
  'storage.load.error',
  'logs.load.error',
]);
const allowed = (code: string) =>
  known.has(code) ||
  /^live\.(rtsp|webrtc|mse)\.(start|prepare|socket|negotiated|unsupported|reused|ready|timeout|error|ended)$/.test(
    code,
  ) ||
  /^menu\.(camerasList|cameraEvents|retained|storage|system|logs|diagnostics|settings|author|report)$/.test(
    code,
  ) ||
  /^(clip|share)\.(http|invalid|login|download\.(start|complete|error|timeout))$/.test(
    code,
  ) ||
  /^(api\.(events|config|stats|recordings|logs|other)\.(GET|POST|DELETE)|auth\.login)\.(http|network|timeout|invalid)$/.test(
    code,
  );

const sanitize = (item: Diagnostic): Diagnostic | undefined => {
  if (
    !item ||
    typeof item.code !== 'string' ||
    !allowed(item.code) ||
    !Number.isFinite(item.time)
  )
    return;
  const metrics: Metrics = {};
  for (const key of fields) {
    const n = item.metrics?.[key];
    if (typeof n === 'number' && Number.isFinite(n))
      metrics[key] = Math.round(n);
  }
  return {
    code: item.code,
    time: item.time,
    metrics,
    level:
      item.level === 'error' || item.level === 'warn' ? item.level : 'info',
  };
};

export function flushDiagnostics() {
  clearTimeout(pending);
  pending = undefined;
  const target = storage;
  if (!target) return writes;
  writes = writes
    .then(async () => {
      await target.write(JSON.stringify(entries));
    })
    .catch(() => {
      // A full or purged cache must not interfere with the viewer.
    });
  return writes;
}

function update(next: Diagnostic[]) {
  entries = next.slice(-limit);
  listeners.forEach(notify => notify());
  if (storage && !pending) pending = setTimeout(flushDiagnostics, 800);
}

export async function startDiagnostics(target: Storage) {
  const before = generation;
  let previous: Diagnostic[] = [];
  try {
    const saved = JSON.parse(await target.read());
    if (Array.isArray(saved)) {
      previous = saved
        .slice(-limit)
        .map(sanitize)
        .filter((x): x is Diagnostic => !!x);
    }
  } catch {
    // First launch or cache was cleared by iOS.
  }
  storage = target;
  if (generation === before) update([...previous, ...entries]);
  else await flushDiagnostics();
}

export function logDiagnostic(
  code: string,
  metrics: Metrics = {},
  level: Level = 'info',
) {
  const entry = sanitize({code, metrics, level, time: Date.now()});
  if (!entry) return;
  update([...entries, entry]);
}
export function clearDiagnostics() {
  generation++;
  update([]);
  return flushDiagnostics();
}
export const readDiagnostics = () => entries;
export function subscribeDiagnostics(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}
export const metricText = ({metrics}: Diagnostic) =>
  Object.entries(metrics)
    .map(([name, n]) => name + '=' + n)
    .join('  ');
export const diagnosticText = (items: Diagnostic[]) =>
  items
    .map(item =>
      [
        new Date(item.time).toISOString(),
        item.level,
        item.code,
        metricText(item),
      ]
        .join(' ')
        .trim(),
    )
    .join('\n');
