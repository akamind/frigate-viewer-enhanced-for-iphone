import {Buffer} from 'buffer';
import RNFetchBlob from 'rn-fetch-blob';
import {logDiagnostic} from '../../helpers/diagnostics';
import {
  authorizationHeader,
  buildServerApiUrl,
  loginToFrigate,
} from '../../helpers/rest';
import {Server} from '../../store/settings';
import {Recording, recordingPath} from '../recordings/openRecording';
import {clipFile} from './clipFile';

export type Clip = ReturnType<typeof clipFile>;
type DownloadError = 'clip.downloadError' | 'clip.invalid' | 'clip.noRecording';

type DownloadOptions = (
  | {eventId: string; recording?: never; kind?: 'clip' | 'snapshot'}
  | {recording: Recording; eventId?: never; kind?: 'clip'}
) & {
  server: Server;
  attempt: number;
  onProgress: (percent: number | undefined) => void;
  onComplete: (file: Clip) => void;
  onError: (error: DownloadError) => void;
};

const removeFile = (path: string) =>
  RNFetchBlob.fs.unlink(path).catch(() => {});

// Some proxies serve a login page with HTTP 200 and a media MIME type.
// Read only the file signature, never the whole video into JS memory.
async function hasMediaHeader(path: string, snapshot: boolean) {
  const header = path + '.header';
  try {
    await RNFetchBlob.fs.slice(path, header, 0, 8);
    const data = await RNFetchBlob.fs.readFile(header, 'base64');
    const signature = Buffer.from(data, 'base64');
    if (snapshot) {
      return (
        signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff
      );
    }
    const box = signature.toString('ascii', 4, 8);
    return /^(ftyp|styp|moov|moof|mdat|free|skip|wide|sidx|uuid)$/.test(box);
  } finally {
    await removeFile(header);
  }
}

export function downloadClip({
  server,
  eventId,
  recording,
  attempt,
  kind = 'clip',
  onProgress,
  onComplete,
  onError,
}: DownloadOptions) {
  const snapshot = kind === 'snapshot';
  const category = snapshot ? 'share' : 'clip';
  const resource = snapshot ? 'snapshot.jpg?bbox=1' : 'clip.mp4';
  const endpoint = recording
    ? recordingPath(recording)
    : `events/${encodeURIComponent(eventId)}/${resource}`;
  const url = `${buildServerApiUrl(server)}/${endpoint}`;
  // The library's default temporary directory is Documents on iOS.
  const token = Date.now() + '-' + Math.random().toString(36).slice(2);
  const path = `${RNFetchBlob.fs.dirs.CacheDir}/${kind}-${token}.${
    snapshot ? 'jpg' : 'mp4'
  }`;
  const started = Date.now();
  let active = true;
  let task: ReturnType<typeof RNFetchBlob.fetch> | undefined;
  let bytes = 0;
  let status = 0;
  let idleTimer: ReturnType<typeof setTimeout>;
  const context = () => ({status, bytes, elapsedMs: Date.now() - started});

  const cleanup = () => {
    if (!active) {
      return;
    }
    active = false;
    clearTimeout(idleTimer);
    clearTimeout(totalTimer);
    task?.cancel();
    removeFile(path);
  };

  const timeout = () => {
    if (active) {
      logDiagnostic(category + '.download.timeout', context(), 'error');
      cleanup();
      onError('clip.downloadError');
    }
  };
  const totalTimer = setTimeout(timeout, (recording ? 10 : 3) * 60000);
  const resetIdleTimer = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(timeout, 25000);
  };

  async function run() {
    let error: DownloadError = 'clip.downloadError';
    try {
      for (let retry = 0; retry <= 1; retry++) {
        bytes = 0;
        status = 0;
        resetIdleTimer();
        onProgress(undefined);
        logDiagnostic(category + '.download.start', {attempt});
        let receiving = true;
        task = RNFetchBlob.config({path})
          .fetch('GET', url, authorizationHeader(server))
          .progress((received, total) => {
            // Native progress events may contain strings, or an unknown total.
            if (active && receiving && Number(received) > bytes) {
              bytes = Number(received);
              resetIdleTimer();
              if (total > 0) {
                onProgress(Math.min(100, Math.floor((bytes / total) * 100)));
              }
            }
          });
        const response = await task;
        receiving = false;
        if (!active) {
          removeFile(path);
          return;
        }
        const info = response.info();
        status = Number(info.status) || 0;
        logDiagnostic(
          category + '.http',
          context(),
          status >= 400 ? 'error' : 'info',
        );
        if (recording && (status === 400 || status === 404)) {
          logDiagnostic('recording.empty', {status}, 'warn');
          cleanup();
          onError('clip.noRecording');
          return;
        }
        if (status === 401 && server.auth === 'frigate' && retry === 0) {
          resetIdleTimer();
          logDiagnostic(category + '.login');
          await removeFile(path);
          if (!active) {
            return;
          }
          await loginToFrigate(server);
          if (!active) {
            return;
          }
          continue;
        }
        if (status < 200 || status >= 300) {
          throw new Error('Clip download failed');
        }
        error = 'clip.invalid';
        const headers = info.headers;
        const type = headers?.['Content-Type'] || headers?.['content-type'];
        const clip = clipFile(response.path(), status, type);
        bytes = Number((await RNFetchBlob.fs.stat(clip.path)).size);
        const length = Number(
          headers?.['Content-Length'] || headers?.['content-length'],
        );
        const encoded =
          headers?.['Content-Encoding'] || headers?.['content-encoding'];
        if (!active) {
          return;
        }
        if (
          !(bytes > 8) ||
          (!encoded && length > 0 && bytes !== length) ||
          !(await hasMediaHeader(clip.path, snapshot))
        ) {
          throw new Error('Invalid clip file');
        }
        if (active) {
          clearTimeout(idleTimer);
          clearTimeout(totalTimer);
          logDiagnostic(category + '.download.complete', context());
          onComplete(clip);
        }
        return;
      }
    } catch {
      if (active) {
        logDiagnostic(
          category +
            (error === 'clip.invalid' ? '.invalid' : '.download.error'),
          context(),
          'error',
        );
        cleanup();
        onError(error);
      }
    }
  }

  run();
  return cleanup;
}
