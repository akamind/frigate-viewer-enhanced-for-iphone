/* eslint-env jest */
import React from 'react';
import {Platform} from 'react-native';
import {createIntl, IntlProvider} from 'react-intl';
import {act, create} from 'react-test-renderer';
import {Dropdown} from '../components/forms/Dropdown';
import {emptyServer} from '../store/settings';
import {liveSchema} from '../views/settings/LiveSettings';
import {ServerForm} from '../views/settings/ServerForm';
import pt from '../i18n/pt';

jest.mock('@ant-design/icons-react-native', () => ({IconOutline: 'Icon'}));
jest.mock('react-native-navigation', () => ({
  Navigation: {dismissModal: jest.fn().mockResolvedValue(undefined)},
}));
jest.mock('../store/store', () => ({useAppSelector: () => 'light'}));

const server = {
  ...emptyServer(),
  host: 'nvr.local',
  auth: 'frigate',
  credentials: {username: 'viewer', password: 'example'},
};
const custom = {mode: 'rtsp', rtspHost: 'relay.local', rtspPort: 18554};
const originalOS = Platform.OS;
let screen;
const submit = jest.fn();
const field = id => screen.root.findByProps({testID: 'server-' + id}).props;
const change = (id, value) => act(async () => field(id).onChangeText(value));
const save = () => act(async () => field('save').onPress());
const mode = () =>
  screen.root
    .findAllByType(Dropdown)
    .find(node => node.props.options.some(item => item.value === 'rtsp'))
    ?.props;
const choose = value => act(async () => mode().onValueChange(value));
const prepare = value =>
  act(async () => field('live-prepare').onValueChange(value));

async function render(profile, locale = 'en') {
  await act(async () => {
    screen = create(
      <IntlProvider locale={locale} messages={locale === 'pt' ? pt : {}}>
        <ServerForm componentId="settings" server={profile} onSubmit={submit} />
      </IntlProvider>,
    );
  });
}

afterEach(() => {
  if (screen) act(() => screen.unmount());
  screen = undefined;
  Platform.OS = originalOS;
  submit.mockClear();
});

test('an existing server without live settings inherits its API host', async () => {
  await render(server);
  expect(mode().value).toBe('auto');
  expect(field('live-prepare').value).toBe(true);
  expect(field('rtsp-host').placeholder).toBe(server.host);
  expect(field('rtsp-host').value).toBe('');
  expect(field('rtsp-port').value).toBe('8554');
  await change('host', 'other.local');
  expect(field('rtsp-host').placeholder).toBe('other.local');
  await save();
  expect(submit).toHaveBeenCalledWith({
    ...server,
    host: 'other.local',
    live: {mode: 'auto', rtspPort: 8554, prepare: true},
  });
});

test('custom RTSP settings are independent of API login and port', async () => {
  await render(server, 'pt');
  expect(mode().label).toBe('Conexão');
  expect(field('live-prepare').accessibilityLabel).toBe(
    'Preparar vídeo no painel',
  );
  await choose('rtsp');
  await change('rtsp-host', ' relay.local ');
  await change('rtsp-port', '18554');
  await save();
  expect(submit).toHaveBeenCalledWith({
    ...server,
    live: {...custom, prepare: true},
  });
});

test('an older profile prepares by default and keeps the choice while JPEG hides it', async () => {
  await render({...server, live: custom});
  expect(field('live-prepare').value).toBe(true);
  await choose('webrtc');
  await prepare(false);
  await choose('jpeg');
  expect(
    screen.root.findAllByProps({testID: 'server-live-prepare'}),
  ).toHaveLength(0);
  await save();
  expect(submit).toHaveBeenCalledWith({
    ...server,
    live: {...custom, mode: 'jpeg', prepare: false},
  });
});

test('a saved opt-out survives switching protocols and can be turned back on', async () => {
  await render({...server, live: {...custom, prepare: false}});
  expect(field('live-prepare').value).toBe(false);
  await choose('auto');
  expect(field('live-prepare').value).toBe(false);
  await prepare(true);
  await save();
  expect(submit).toHaveBeenCalledWith({
    ...server,
    live: {...custom, mode: 'auto', prepare: true},
  });
});

test('switching protocols keeps the RTSP overrides when editing a profile', async () => {
  await render({...server, live: custom});
  await choose('jpeg');
  expect(screen.root.findAllByProps({testID: 'server-rtsp-host'})).toHaveLength(
    0,
  );
  await choose('auto');
  expect(field('rtsp-host').value).toBe(custom.rtspHost);
  expect(field('rtsp-port').value).toBe(String(custom.rtspPort));
  await choose('webrtc');
  await save();
  expect(submit).toHaveBeenCalledWith({
    ...server,
    live: {...custom, mode: 'webrtc', prepare: true},
  });
});

test('invalid overrides prevent saving until cleared', async () => {
  await render({...server, live: custom});
  await change('rtsp-host', 'rtsp://user:secret@relay.local/example');
  await change('rtsp-port', '65536');
  await save();
  expect(submit).not.toHaveBeenCalled();
  await change('rtsp-host', '');
  await change('rtsp-port', '');
  await save();
  expect(submit).toHaveBeenCalledWith({
    ...server,
    live: {mode: 'rtsp', rtspPort: 8554, prepare: true},
  });
});

test('Android keeps existing settings without showing iOS controls', async () => {
  Platform.OS = 'android';
  await render({...server, live: custom});
  expect(mode()).toBeUndefined();
  await save();
  expect(submit).toHaveBeenCalledWith({...server, live: custom});
});

test('validates hosts without URL parts and limits ports to integers', () => {
  const schema = liveSchema(createIntl({locale: 'en'}));
  const valid = (rtspHost, rtspPort = '8554') =>
    schema.isValidSync({mode: 'auto', rtspHost, rtspPort});
  for (const host of ['nvr.local', '10.1.0.1', '[fd00::1]', '[::1]', '']) {
    expect(valid(host)).toBe(true);
  }
  for (const host of [
    'user@host',
    'host:8554',
    'host/a',
    'host?auth',
    'rtsp://host',
    'host#x',
    'host name',
    '256.0.0.1',
    '[a::b::c]',
    '[2001:db8]',
  ]) {
    expect(valid(host)).toBe(false);
  }
  for (const port of ['1', '65535', '']) expect(valid('', port)).toBe(true);
  for (const port of ['0', '65536', '1.5', '-1', '1e3'])
    expect(valid('', port)).toBe(false);
});
