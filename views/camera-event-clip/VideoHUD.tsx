import {IconOutline} from '@ant-design/icons-react-native';
import React, {FC, useEffect, useRef, useState} from 'react';
import {Animated, StyleSheet, Text, View, ViewProps} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import {formatVideoTime} from '../../helpers/locale';

const styles = StyleSheet.create({
  wrapper: {width: '100%', height: '100%'},
  hud: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#0A0B0EDA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0A0B0EDA',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 10,
  },
  time: {
    color: 'white',
    fontSize: 21,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
});

interface IVideoHUDProps extends ViewProps {
  paused: boolean;
  currentTime?: number;
  duration?: number;
  onPaused: (paused: boolean) => void;
  onSeek: (pos: number) => void;
}

export const VideoHUD: FC<IVideoHUDProps> = ({
  paused,
  currentTime,
  duration = 0,
  onPaused,
  onSeek,
  children,
}) => {
  const [preview, setPreview] = useState<number>();
  const start = useRef<{time: number; paused: boolean}>();
  const width = useRef(0);
  const opacity = useRef(new Animated.Value(0)).current;
  const previousPause = useRef(paused);

  // Keep the frame unobstructed while inspecting a paused clip.
  useEffect(() => {
    const changed = previousPause.current !== paused;
    previousPause.current = paused;
    if (!changed || start.current) {
      return;
    }
    opacity.setValue(1);
    const fade = Animated.timing(opacity, {
      toValue: 0,
      delay: 420,
      duration: 180,
      useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [paused, opacity]);

  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((_, success) => {
      if (success) {
        onPaused(!paused);
      }
    });

  const position = (translation: number) =>
    Math.max(
      0,
      Math.min(
        duration,
        (start.current?.time ?? 0) +
          (translation * duration) / Math.max(1, width.current),
      ),
    );

  const scrub = Gesture.Pan()
    .runOnJS(true)
    .enabled(currentTime !== undefined && duration > 0)
    .maxPointers(1)
    .activeOffsetX([-16, 16])
    .failOffsetY([-16, 16])
    .onStart(() => {
      start.current = {time: currentTime ?? 0, paused};
      if (!paused) {
        onPaused(true);
      }
    })
    .onUpdate(event => setPreview(position(event.translationX)))
    .onFinalize((event, success) => {
      if (start.current) {
        if (success) {
          onSeek(position(event.translationX));
        }
        if (!start.current.paused) {
          onPaused(false);
        }
        start.current = undefined;
        setPreview(undefined);
      }
    });

  return (
    <GestureDetector gesture={Gesture.Exclusive(scrub, tap)}>
      <View
        style={styles.wrapper}
        onLayout={event => {
          width.current = event.nativeEvent.layout.width;
        }}>
        {children}
        <View
          style={styles.hud}
          pointerEvents="none"
          accessibilityElementsHidden>
          {preview === undefined ? (
            <Animated.View style={[styles.button, {opacity}]}>
              <IconOutline
                name={paused ? 'caret-right' : 'pause'}
                color="white"
                size={36}
              />
            </Animated.View>
          ) : (
            <View style={styles.preview}>
              <IconOutline
                name={
                  preview < (start.current?.time ?? 0) ? 'backward' : 'forward'
                }
                color="#65B5FF"
                size={24}
              />
              <Text style={styles.time}>{formatVideoTime(preview)}</Text>
            </View>
          )}
        </View>
      </View>
    </GestureDetector>
  );
};
