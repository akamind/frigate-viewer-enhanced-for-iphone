import {Buffer} from 'buffer';
import {logDiagnostic} from './diagnostics';
import {Server} from '../store/settings';

export const buildServerUrl = (server: Server) => {
  const {protocol, host, port, path} = server;
  const pathPart = path
    ? `${path
        .split('/')
        .filter(p => p !== '')
        .join('/')}/`
    : '';
  return protocol && host
    ? `${protocol}://${host}${port ? `:${port}` : ''}/${pathPart}`
    : undefined;
};

export const buildServerApiUrl = (server: Server) => {
  const serverUrl = buildServerUrl(server);
  return serverUrl ? `${serverUrl}api` : undefined;
};

export const authorizationHeader: (server: Server) => {
  Authorization?: string;
} = server =>
  server.auth === 'basic'
    ? {
        Authorization: `Basic ${Buffer.from(
          `${server.credentials.username}:${server.credentials.password}`,
        ).toString('base64')}`,
      }
    : {};

interface QueryOptions {
  queryParams?: Record<string, string>;
  json?: boolean;
}

async function request(url: string, options: RequestInit, code: string) {
  const controller = new AbortController();
  const start = Date.now();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, {
      ...options,
      credentials: 'include',
      signal: controller.signal,
    });
    logDiagnostic(
      code + '.http',
      {status: response.status, elapsedMs: Date.now() - start},
      response.ok ? 'info' : 'error',
    );
    return response;
  } catch (error) {
    logDiagnostic(
      code + (controller.signal.aborted ? '.timeout' : '.network'),
      {elapsedMs: Date.now() - start},
      'error',
    );
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

const logins = new WeakMap<Server, Promise<void>>();
export function loginToFrigate(server: Server): Promise<void> {
  const pending = logins.get(server);
  if (pending) return pending;
  const login = request(
    buildServerApiUrl(server) + '/login',
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        user: server.credentials.username,
        password: server.credentials.password,
      }),
    },
    'auth.login',
  )
    .then(response => {
      if (!response.ok) throw new Error('Authentication failed');
    })
    .finally(() => logins.delete(server));
  logins.set(server, login);
  return login;
}

async function query<T>(
  server: Server,
  method: 'GET' | 'POST' | 'DELETE',
  endpoint: string,
  {queryParams, json}: QueryOptions = {},
): Promise<T> {
  const base = buildServerApiUrl(server);
  if (!base) throw new Error('Missing server');
  const params = queryParams
    ? '?' +
      Object.entries(queryParams)
        .map(
          ([key, value]) =>
            encodeURIComponent(key) + '=' + encodeURIComponent(value),
        )
        .join('&')
    : '';
  const route = /^[^/]+\/recordings(?:\/summary)?$/.test(endpoint)
    ? 'recordings'
    : endpoint.split('/')[0];
  const category = ['events', 'config', 'stats', 'recordings', 'logs'].includes(
    route,
  )
    ? route
    : 'other';
  const code = 'api.' + category + '.' + method;
  const send = () =>
    request(
      base + '/' + endpoint + params,
      {
        method,
        headers: authorizationHeader(server),
      },
      code,
    );
  let response = await send();
  if (response.status === 401 && server.auth === 'frigate') {
    await loginToFrigate(server);
    response = await send();
  }
  if (!response.ok) throw new Error('HTTP ' + response.status);
  try {
    return await (json === false ? response.text() : response.json());
  } catch (error) {
    logDiagnostic(code + '.invalid', {status: response.status}, 'error');
    throw error;
  }
}

const api = {
  get: <T>(server: Server, endpoint: string, options?: QueryOptions) =>
    query<T>(server, 'GET', endpoint, options),
  post: <T>(server: Server, endpoint: string, options?: QueryOptions) =>
    query<T>(server, 'POST', endpoint, options),
  del: <T>(server: Server, endpoint: string, options?: QueryOptions) =>
    query<T>(server, 'DELETE', endpoint, options),
};
export const useRest = () => api;
