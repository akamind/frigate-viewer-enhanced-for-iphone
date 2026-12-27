import {IconOutline} from '@ant-design/icons-react-native';
import React, {FC, useRef, useState} from 'react';
import {
  GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useIntl} from 'react-intl';
import {formatVideoTime} from '../../helpers/locale';
import {messages} from '../camera-events/messages';

interface IProgressBarProps {
  paused: boolean;
  currentTime: number;
  duration: number;
  onPausePress: (paused: boolean) => void;
  onSeek: (pos: number) => void;
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    paddingLeft: 8,
    paddingRight: 18,
    paddingVertical: 6,
    borderRadius: 30,
    backgroundColor: '#1C1E23F2',
    borderColor: '#FFFFFF33',
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  play: {
    height: 48,
    width: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {backgroundColor: '#B9DCFF'},
  time: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  scrubber: {
    flex: 1,
    height: 48,
    justifyContent: 'center',
    marginHorizontal: 3,
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#737780',
    justifyContent: 'center',
  },
  fill: {height: '100%', borderRadius: 3, backgroundColor: '#65B5FF'},
  thumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    backgroundColor: 'white',
  },
  dragging: {width: 22, height: 22, marginLeft: -11, borderRadius: 11},
});

export const ProgressBar: FC<IProgressBarProps> = ({
  paused,
  currentTime,
  duration,
  onPausePress,
  onSeek,
}) => {
  const intl = useIntl();
  const width = useRef(0);
  const wasPaused = useRef<boolean>();
  const [preview, setPreview] = useState<number>();
  const clamp = (time: number) => Math.max(0, Math.min(duration, time));
  const shown = clamp(preview ?? currentTime);
  const percent = `${duration > 0 ? (shown / duration) * 100 : 0}%` as const;
  const position = (event: GestureResponderEvent) =>
    clamp((event.nativeEvent.locationX / width.current) * duration);

  const finish = () => {
    if (wasPaused.current === false) {
      onPausePress(false);
    }
    wasPaused.current = undefined;
    setPreview(undefined);
  };

  return (
    <View style={styles.bar}>
      <Pressable
        testID="clip-play-pause"
        accessibilityRole="button"
        accessibilityLabel={intl.formatMessage(
          messages[paused ? 'action.play' : 'action.pause'],
        )}
        onPress={() => onPausePress(!paused)}
        style={({pressed}) => [styles.play, pressed && styles.pressed]}>
        <IconOutline
          name={paused ? 'caret-right' : 'pause'}
          color="#121318"
          size={25}
        />
      </Pressable>
      <Text style={styles.time} maxFontSizeMultiplier={1.25}>
        {formatVideoTime(shown)}
      </Text>
      <View
        testID="clip-scrubber"
        style={styles.scrubber}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={intl.formatMessage(messages['clip.position'])}
        accessibilityValue={{
          min: 0,
          now: Math.round(shown),
          max: Math.round(duration),
        }}
        accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
        onAccessibilityAction={({nativeEvent}) => {
          onSeek(
            clamp(shown + (nativeEvent.actionName === 'increment' ? 5 : -5)),
          );
        }}
        onLayout={event => {
          width.current = event.nativeEvent.layout.width;
        }}
        onStartShouldSetResponder={() => width.current > 0 && duration > 0}
        onResponderGrant={event => {
          wasPaused.current = paused;
          if (!paused) {
            onPausePress(true);
          }
          setPreview(position(event));
        }}
        onResponderMove={event => setPreview(position(event))}
        onResponderRelease={event => {
          onSeek(position(event));
          finish();
        }}
        onResponderTerminate={finish}>
        <View style={styles.track} pointerEvents="none">
          <View style={[styles.fill, {width: percent}]} />
          <View
            style={[
              styles.thumb,
              {left: percent},
              preview !== undefined && styles.dragging,
            ]}
          />
        </View>
      </View>
      <Text style={styles.time} maxFontSizeMultiplier={1.25}>
        {formatVideoTime(duration)}
      </Text>
    </View>
  );
};
