import React, {FC, useState} from 'react';
import {TextInput, TextInputProps} from 'react-native';
import {useTheme} from '../../helpers/colors';
import {useFormsStyles} from './styles';

export const Input: FC<TextInputProps> = ({
  style,
  onFocus,
  onBlur,
  ...props
}) => {
  const styles = useFormsStyles();
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <TextInput
      placeholderTextColor={theme.muted}
      selectionColor={theme.link}
      autoCorrect={false}
      autoCapitalize="none"
      returnKeyType="done"
      style={[styles.input, styles.inputText, focused && styles.focused, style]}
      onFocus={event => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={event => {
        setFocused(false);
        onBlur?.(event);
      }}
      {...props}
    />
  );
};
