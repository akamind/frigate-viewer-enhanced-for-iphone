import {
  Navigation,
  OptionsModalPresentationStyle,
} from 'react-native-navigation';
import type {ICameraEvent} from '../camera-events/CameraEvent';
import {logDiagnostic} from '../../helpers/diagnostics';

export interface Recording {
  camera: string;
  start_time: number;
  end_time: number;
}

// Use the recording archive directly. These intervals have no event ID.
export function recordingPath({
  camera,
  start_time: start,
  end_time: end,
}: Recording) {
  if (
    !camera ||
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start <= 0 ||
    end <= start ||
    end - start > 300
  )
    throw new Error('Invalid recording interval');
  return (
    encodeURIComponent(camera) + '/start/' + start + '/end/' + end + '/clip.mp4'
  );
}

export async function openRecording(
  camera: string,
  start: number,
  end: number,
) {
  const recording: Recording = {camera, start_time: start, end_time: end};
  recordingPath(recording);
  logDiagnostic('recording.open');
  return presentClip({recording});
}

export function openRecordedEvent(event: ICameraEvent) {
  logDiagnostic('recording.event');
  return presentClip({event});
}

async function presentClip(
  media: {recording: Recording} | {event: ICameraEvent},
) {
  const id = await Navigation.showModal({
    component: {
      name: 'CameraEventClip',
      passProps: {...media, appeared: false},
      options: {
        animations: {showModal: {enter: {waitForRender: true}}},
        modalPresentationStyle: OptionsModalPresentationStyle.fullScreen,
        layout: {orientation: ['portrait', 'landscape']},
      },
    },
  });
  Navigation.updateProps(id, {...media, appeared: true});
}
