import React, {FC, PropsWithChildren} from 'react';
import {Text, View} from 'react-native';
import {useStyles} from '../../helpers/colors';

interface ISectionProps {
  header: string | JSX.Element;
}

export const Section: FC<PropsWithChildren<ISectionProps>> = ({
  header,
  children,
}) => {
  const styles = useStyles(({theme}) => ({
    wrapper: {marginTop: 22},
    header: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.muted,
      marginLeft: 10,
      marginBottom: 7,
    },
    group: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 4,
    },
    custom: {marginVertical: 10},
  }));

  if (typeof header !== 'string') {
    return (
      <View style={styles.custom}>
        {header}
        {children}
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Text accessibilityRole="header" style={styles.header}>
        {header}
      </Text>
      <View style={styles.group}>{children}</View>
    </View>
  );
};
