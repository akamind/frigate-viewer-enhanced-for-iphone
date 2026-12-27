/* eslint-env jest */
import {
  clearDiagnostics,
  diagnosticText,
  flushDiagnostics,
  logDiagnostic,
  readDiagnostics,
  startDiagnostics,
  subscribeDiagnostics,
} from '../helpers/diagnostics';

beforeEach(async () => {
  await clearDiagnostics();
});
afterEach(async () => {
  await flushDiagnostics();
});

test('exports only safe codes and approved numeric metrics, without raw headers, paths or messages', () => {
  logDiagnostic(
    'clip.http',
    {
      status: 401,
      elapsedMs: 422,
      bytes: NaN,
      attempt: 1,
      percent: 'secret',
      headers: {password: '123'},
      url: 'https://camera.invalid/token',
      host: 'secret',
      id: 'cameraTest',
    },
    'error',
  );
  logDiagnostic('api.https://camera.invalid/?secret');
  logDiagnostic('clip.username.example');
  const text = diagnosticText(readDiagnostics());
  expect(text).toContain('error clip.http status=401');
  expect(text).toContain('elapsedMs=422');
  expect(text).not.toMatch(
    /123 |camera|secret|username|password|headers|url|NaN/,
  );
  expect(readDiagnostics()).toHaveLength(1);
});
test('caps history, batches disk writes, notifies changes and persists a clear', async () => {
  const storage = {read: async () => '{invalid', write: jest.fn()};
  await startDiagnostics(storage);
  const changed = jest.fn();
  const unsubscribe = subscribeDiagnostics(changed);
  for (let i = 0; i < 220; i++) logDiagnostic('clip.http', {bytes: i});
  await flushDiagnostics();
  expect(readDiagnostics()).toHaveLength(160);
  expect(readDiagnostics()[0].metrics.bytes).toBe(60);
  expect(changed).toHaveBeenCalledTimes(220);
  unsubscribe();
  expect(storage.write).toHaveBeenCalledTimes(1);
  await clearDiagnostics();
  expect(storage.write).toHaveBeenLastCalledWith('[]');
});
test('filters saved fields and preserves startup events during asynchronous load', async () => {
  let resolve;
  const read = new Promise(done => {
    resolve = done;
  });
  const start = startDiagnostics({read: () => read, write: jest.fn()});
  logDiagnostic('app.start');
  resolve(
    JSON.stringify([
      {
        time: 1,
        code: 'api.events.GET.http',
        metrics: {status: 200, password: 43},
        secret: 'test',
      },
      null,
    ]),
  );
  await start;
  expect(readDiagnostics().map(row => row.code)).toEqual([
    'api.events.GET.http',
    'app.start',
  ]);
  expect(JSON.stringify(readDiagnostics())).not.toMatch(/secret|password/);
});
