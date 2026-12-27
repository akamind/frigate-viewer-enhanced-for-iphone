/* eslint-env jest */
import React from 'react';
import {Alert} from 'react-native';
import {act, create} from 'react-test-renderer';
import {loginToFrigate} from '../helpers/rest';
import {PictureInPicture} from '../views/camera-preview/PictureInPicture';

jest.mock('react-native/Libraries/ReactNative/requireNativeComponent', () => ({
  __esModule: true,
  default: name => name,
}));
jest.mock('../helpers/locale', () => ({
  makeMessages: (_, messages) => messages,
}));
jest.mock('react-intl', () => ({
  useIntl: () => ({formatMessage: text => text}),
}));
jest.mock('../helpers/rest', () => ({
  ...jest.requireActual('../helpers/rest'),
  loginToFrigate: jest.fn().mockResolvedValue(undefined),
}));

const exit = jest.fn();
let screen;
const display = () => screen.root.findByType('FVPiPView');
const send = (state, status) =>
  act(async () => display().props.onPiPState({nativeEvent: {state, status}}));

function open(auth = 'frigate') {
  const server = {host: 'camera.test', protocol: 'https', auth};
  act(() => {
    screen = create(
      <PictureInPicture server={server} camera="front door" onExit={exit} />,
    );
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  act(() => screen.unmount());
  jest.restoreAllMocks();
});

test('an expired Frigate session remounts the native view once on opening', async () => {
  open();
  const initial = display();
  expect(initial.props.uri).toBe(
    'https://camera.test/api/front%20door/latest.jpg?bbox=1&height=360',
  );
  await send('error', 401);
  expect(display()).not.toBe(initial);
  expect(exit).not.toHaveBeenCalled();
  expect(Alert.alert).not.toHaveBeenCalled();
  await send('error', 401);
  expect(loginToFrigate).toHaveBeenCalledTimes(1);
  expect(exit).toHaveBeenCalledTimes(1);
  expect(Alert.alert).toHaveBeenCalledWith(
    'PiP',
    expect.stringMatching(/start/),
  );
});

test('a failure during playback reports interruption without reopening PiP', async () => {
  open();
  await send('started');
  await send('error', 401);
  expect(loginToFrigate).not.toHaveBeenCalled();
  expect(exit).toHaveBeenCalledTimes(1);
  expect(Alert.alert).toHaveBeenCalledWith(
    'PiP',
    expect.stringMatching(/interrupted/),
  );
});

test('canceling during login ignores the late failure', async () => {
  let reject;
  loginToFrigate.mockReturnValueOnce(
    new Promise((_, fail) => {
      reject = fail;
    }),
  );
  open();
  await send('error', 401);
  act(() => screen.root.findByProps({testID: 'pip-return'}).props.onPress());
  await act(async () => reject(new Error('login failed')));
  expect(exit).toHaveBeenCalledTimes(1);
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('a server without Frigate authentication cannot start a login', async () => {
  open('none');
  await send('error', 401);
  expect(loginToFrigate).not.toHaveBeenCalled();
  expect(exit).toHaveBeenCalledTimes(1);
});
