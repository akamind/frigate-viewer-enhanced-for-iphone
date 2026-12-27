import {makeMessages} from '../../helpers/locale';

export const messages = makeMessages('camerasList', {
  'gesture.tap': 'Tap for live view',
  'gesture.guide':
    'Tap for live view. Swipe right for events or left for recordings.',
  'gesture.hint':
    'Double-tap for live view. Use the Actions menu for events and recordings.',
  'topBar.title': 'List of cameras',
  noCameras: 'No cameras',
  events: 'Events',
  live: 'Live',
  recordings: 'Recordings',
  recordingsFor: 'Recordings of {cameraName}',
  lastEvent: 'Last event',
  labels: 'Labels',
  eventsFor: 'Events for {cameraName}',
  liveFor: 'Live view of {cameraName}',
});
