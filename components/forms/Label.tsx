import React, {FC, PropsWithChildren} from 'react';
import {Text, View} from 'react-native';
import {useStyles} from '../../helpers/colors';

export interface ILabelProps {
  text: string;
  touched?: boolean;
  error?: string;
  required?: boolean;
  inline?: boolean;
}

export const Label: FC<PropsWithChildren<ILabelProps>> = ({
  text,
  touched,
  error,
  required,
  inline,
  children,
}) => {
  const styles = useStyles(({theme}) => ({
    wrapper: {paddingVertical: 9},
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 36,
    },
    text: {color: theme.text, fontSize: 15, fontWeight: '500', marginBottom: 7},
    inlineText: {flex: 1, marginRight: 12, marginBottom: 0, fontSize: 16},
    error: {color: theme.error, marginTop: 5, fontSize: 14},
  }));

  return (
    <View style={styles.wrapper}>
      <View style={inline && styles.row}>
        <Text style={[styles.text, inline && styles.inlineText]}>
          {text}
          {required && <Text style={styles.error}> *</Text>}
        </Text>
        {children}
      </View>
      {touched && error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
};
