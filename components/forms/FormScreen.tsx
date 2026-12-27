import React, {FC, PropsWithChildren} from 'react';
import {useIntl} from 'react-intl';
import {
  Keyboard,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useStyles} from '../../helpers/colors';
import {messages} from '../../views/settings/messages';

interface FormProps {
  testID: string;
  title: string;
  onCancel: () => void;
  onSave: () => void;
  saveDisabled?: boolean;
}

export const FormScreen: FC<PropsWithChildren<FormProps>> = ({
  testID,
  title,
  onCancel,
  onSave,
  saveDisabled,
  children,
}) => {
  const intl = useIntl();
  const styles = useStyles(({theme}) => ({
    screen: {flex: 1, backgroundColor: theme.background},
    bar: {
      backgroundColor: theme.surface,
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderBottomColor: theme.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    title: {
      flex: 1,
      textAlign: 'center',
      fontSize: 17,
      fontWeight: '700',
      color: theme.text,
    },
    action: {
      minHeight: 44,
      minWidth: 80,
      maxWidth: '30%',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      paddingHorizontal: 6,
    },
    cancel: {color: theme.link, fontSize: 16, textAlign: 'center'},
    save: {backgroundColor: theme.accentSoft},
    saveText: {fontWeight: '700'},
    pressed: {opacity: 0.55},
    disabled: {color: theme.muted},
    content: {paddingHorizontal: 16, paddingBottom: 36},
  }));

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          testID={`${testID}-cancel`}
          onPress={onCancel}
          style={({pressed}) => [styles.action, pressed && styles.pressed]}>
          <Text style={styles.cancel}>
            {intl.formatMessage(messages['action.cancel'])}
          </Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          testID={`${testID}-save`}
          accessibilityState={{disabled: saveDisabled}}
          disabled={saveDisabled}
          onPress={() => {
            Keyboard.dismiss();
            onSave();
          }}
          style={({pressed}) => [
            styles.action,
            styles.save,
            pressed && styles.pressed,
          ]}>
          <Text
            style={[
              styles.cancel,
              styles.saveText,
              saveDisabled && styles.disabled,
            ]}>
            {intl.formatMessage(messages['action.save'])}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
};
