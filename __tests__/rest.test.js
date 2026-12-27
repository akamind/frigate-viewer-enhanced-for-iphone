/* eslint-env jest */
import {useRest} from '../helpers/rest';
import {
  clearDiagnostics,
  diagnosticText,
  readDiagnostics,
} from '../helpers/diagnostics';

const original = global.fetch;
const server = {
  protocol: 'https',
  host: 'my.privateserver.invalid',
  path: '/local/',
  port: 8971,
  auth: 'frigate',
  credentials: {username: 'username', password: 'private-password'},
};
const response = (status, body) => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => body,
  text: async () => String(body),
});
beforeEach(async () => {
  global.fetch = jest.fn();
  await clearDiagnostics();
});
afterEach(() => {
  global.fetch = original;
  jest.useRealTimers();
});

test('retries after 401 and shares one login for concurrent requests', async () => {
  global.fetch
    .mockResolvedValueOnce(response(401))
    .mockResolvedValueOnce(response(401))
    .mockResolvedValueOnce(response(204))
    .mockResolvedValue(response(200, []));
  const opts = {
    queryParams: {cameras: 'Área do portão', before: '1788200000.25'},
  };
  const {get} = useRest();
  await expect(
    Promise.all([get(server, 'events', opts), get(server, 'events', opts)]),
  ).resolves.toEqual([[], []]);
  expect(
    global.fetch.mock.calls.filter(([url]) => url.endsWith('/login')),
  ).toHaveLength(1);
  expect(global.fetch.mock.calls[0][0]).toContain(
    'local/api/events?cameras=%C3%81rea%20do%20port%C3%A3o&before=1788200000.25',
  );
  expect(diagnosticText(readDiagnostics())).not.toMatch(
    /Área|privateserver|username|password|8971|1788200000/,
  );
});
test('rejects an HTTP error even when the server returned JSON or text', async () => {
  global.fetch.mockResolvedValueOnce(response(403, {error: 'private'}));
  await expect(
    useRest().del(server, 'events/id', {json: false}),
  ).rejects.toThrow('HTTP 403');
  expect(readDiagnostics()[0]).toMatchObject({
    level: 'error',
    metrics: {status: 403},
  });
});
test('a second unauthorized response stops the retry loop', async () => {
  global.fetch
    .mockResolvedValueOnce(response(401))
    .mockResolvedValueOnce(response(200))
    .mockResolvedValueOnce(response(401));
  await expect(useRest().get(server, 'events')).rejects.toThrow('HTTP 401');
  expect(global.fetch).toHaveBeenCalledTimes(3);
});
test('aborts a stalled request and logs its stage without the error text', async () => {
  jest.useFakeTimers();
  global.fetch.mockImplementation(
    (url, {signal}) =>
      new Promise((resolve, reject) =>
        signal.addEventListener('abort', () =>
          reject(new Error('aborted secret')),
        ),
      ),
  );
  const request = useRest().get(server, 'config');
  jest.advanceTimersByTime(15001);
  await expect(request).rejects.toThrow('aborted');
  expect(readDiagnostics()[0]).toMatchObject({
    code: 'api.config.GET.timeout',
    level: 'error',
  });
  expect(diagnosticText(readDiagnostics())).not.toContain('secret');
});

test('time range checks use a fixed route code without camera names or dates', async () => {
  global.fetch.mockResolvedValueOnce(response(200, []));
  await useRest().get(server, 'private%20camera/recordings', {
    queryParams: {after: '1792000000', before: '1792000600'},
  });
  expect(readDiagnostics()[0].code).toBe('api.recordings.GET.http');
  expect(diagnosticText(readDiagnostics())).not.toMatch(/private|1792000/);
});
