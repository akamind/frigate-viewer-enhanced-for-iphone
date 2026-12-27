import {authorizationHeader, buildServerUrl} from '../../helpers/rest';
import {DEFAULT_LIVE, LiveSettings, Server} from '../../store/settings';

export type Mode = LiveSettings['mode'];
export type Transport = Exclude<Mode, 'auto'>;
export const names = {rtsp: 'RTSP', webrtc: 'WebRTC', mse: 'MSE', jpeg: 'JPEG'};

function localHost(host: string) {
  const name = host.toLowerCase();
  if (name === 'localhost' || name.endsWith('.local') || name === '[::1]')
    return true;
  if (/^\[(?:f[cd][\da-f]{2}|fe[89ab][\da-f]):[\da-f:]+\]$/.test(name))
    return true;
  const ip = name.split('.');
  if (
    ip.length !== 4 ||
    !ip.every(v => /^(0|[1-9]\d{0,2})$/.test(v) && +v <= 255)
  )
    return false;
  const [a, b] = ip.map(Number);
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

export function livePlan(
  server: Server,
  mode: Mode,
  ios: boolean,
): Transport[] {
  if (!ios || !server.host || mode === 'jpeg') return ['jpeg'];
  if (mode === 'rtsp' || mode === 'webrtc' || mode === 'mse')
    return [mode, 'jpeg'];
  // Never probe a public API hostname on the RTSP port automatically.
  return server.live?.rtspHost || localHost(server.host)
    ? ['rtsp', 'webrtc', 'mse', 'jpeg']
    : ['mse', 'webrtc', 'jpeg'];
}

export function streamSource(
  server: Server,
  camera: string,
  via: Exclude<Transport, 'jpeg'>,
) {
  const name = encodeURIComponent(camera);
  if (via === 'webrtc' || via === 'mse') {
    const base = buildServerUrl(server)?.replace(/ /g, '%20');
    if (!base) return;
    return {
      uri: base.replace(/^http/, 'ws') + 'live/' + via + '/api/ws?src=' + name,
      authorization: authorizationHeader(server).Authorization,
    };
  }
  const live = server.live ?? DEFAULT_LIVE;
  const host = live.rtspHost || server.host;
  const port = live.rtspPort ?? 8554;
  if (
    !/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])$/i.test(host) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  )
    return;
  return {uri: 'rtsp://' + host + ':' + port + '/' + name};
}
