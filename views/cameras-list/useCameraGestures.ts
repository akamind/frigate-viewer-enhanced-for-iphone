import {useRef} from 'react';
import {GestureResponderHandlers, Platform} from 'react-native';

export type CameraAction = 'live' | 'events' | 'recordings';

const horizontal = (dx: number, dy: number) =>
  Math.abs(dx) > 1.5 * Math.abs(dy);

export function useCameraGestures(open: (action: CameraAction) => void) {
  const start = useRef<{x: number; y: number}>();
  const moved = useRef(false);

  // Let the Pressable handle taps and the FlatList handle vertical scrolling.
  // Capture only horizontal drags, measuring from the original touch point.
  const handlers: GestureResponderHandlers = {
    onStartShouldSetResponderCapture: ({
      nativeEvent: {pageX, pageY, touches},
    }) => {
      moved.current = touches.length !== 1;
      start.current = moved.current ? undefined : {x: pageX, y: pageY};
      return false;
    },
    onMoveShouldSetResponderCapture: ({
      nativeEvent: {pageX, pageY, touches},
    }) => {
      if (!start.current) {
        return false;
      }
      const dx = pageX - start.current.x;
      const dy = pageY - start.current.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) {
        return false;
      }
      moved.current = true;
      if (touches.length === 1 && horizontal(dx, dy)) {
        return true;
      }
      start.current = undefined;
      return false;
    },
    onResponderTerminate: () => {
      start.current = undefined;
    },
    onResponderRelease: ({nativeEvent: {pageX, pageY}}) => {
      const origin = start.current;
      start.current = undefined;
      if (!origin) {
        return;
      }
      const dx = pageX - origin.x;
      const dy = pageY - origin.y;
      if (Math.abs(dx) >= 36 && horizontal(dx, dy)) {
        open(dx > 0 ? 'events' : 'recordings');
      }
    },
  };

  return {
    handlers: Platform.OS === 'ios' ? handlers : undefined,
    onTap: () => {
      if (!moved.current) {
        return open('live');
      }
    },
  };
}
