import React, {FC, useMemo} from 'react';
import {useIntl} from 'react-intl';
import {StyleProp, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {messages} from './messages';

const stylesFn = (numColumns: number) =>
  StyleSheet.create({
    wrapper: {
      position: 'absolute',
      left: 2,
      bottom: 1,
      width: '100%',
      padding: 2,
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    label: {
      paddingVertical: 3,
      paddingHorizontal: 5,
      margin: 1,
      color: 'white',
      backgroundColor: '#0757B7',
      fontSize: 13,
      fontWeight: '600',
      borderRadius: 5,
      overflow: 'hidden',
    },
    zone: {
      backgroundColor: 'black',
    },
    score: {
      backgroundColor: '#21344D',
    },
    inProgress: {
      color: 'black',
      backgroundColor: '#FFE19A',
    },
  });

interface IEventLabelsProps {
  endTime: number;
  label: string;
  zones: string[];
  topScore: number;
  style?: StyleProp<ViewStyle>;
  numColumns?: number;
}

export const EventLabels: FC<IEventLabelsProps> = ({
  endTime,
  label,
  zones,
  topScore,
  style,
  numColumns,
}) => {
  const score = useMemo(() => {
    return `${Math.round(topScore * 100)}%`;
  }, [topScore]);
  const isInProgress = useMemo(() => !endTime, [endTime]);
  const intl = useIntl();

  const styles = useMemo(() => stylesFn(numColumns || 1), [numColumns]);

  return (
    <View style={[styles.wrapper, style]}>
      <Text style={[styles.label]}>{label}</Text>
      {zones.map(zone => (
        <Text style={[styles.label, styles.zone]} key={zone}>
          {zone}
        </Text>
      ))}
      {Number.isFinite(topScore) && (
        <Text style={[styles.label, styles.score]}>{score}</Text>
      )}
      {isInProgress && (
        <Text style={[styles.label, styles.inProgress]}>
          {intl.formatMessage(messages['labels.inProgressLabel'])}
        </Text>
      )}
    </View>
  );
};
