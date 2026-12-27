/* eslint-env jest */
import {Navigation} from 'react-native-navigation';
import {openRecording, recordingPath} from '../views/recordings/openRecording';
jest.mock('react-native-navigation', () => ({
  Navigation: {
    showModal: jest.fn().mockResolvedValue('id'),
    updateProps: jest.fn(),
  },
  OptionsModalPresentationStyle: {fullScreen: 'fullScreen'},
}));
test.each([
  [123, 123],
  [0, 123],
  [120, 100],
  [130, 431],
  [120.5, 130],
  [120, Infinity],
])(
  'invalid archive bounds %s through %s are rejected before download',
  (start_time, end_time) => {
    expect(() =>
      recordingPath({start_time, end_time, camera: 'Driveway'}),
    ).toThrow();
  },
);
test('iOS archive player waits for modal appearance', async () => {
  await openRecording('Driveway', 100, 400);
  const recording = {camera: 'Driveway', start_time: 100, end_time: 400};
  expect(Navigation.showModal.mock.calls[0][0].component.passProps).toEqual({
    recording,
    appeared: false,
  });
  expect(Navigation.updateProps).toHaveBeenCalledWith('id', {
    recording,
    appeared: true,
  });
});
