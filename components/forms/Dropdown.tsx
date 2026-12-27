import {IconOutline} from '@ant-design/icons-react-native';
import React, {useState} from 'react';
import {useIntl} from 'react-intl';
import {
  Keyboard,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useStyles, useTheme} from '../../helpers/colors';
import {messages} from '../../views/settings/messages';

interface DropdownProps<T> {
  label: string;
  value: T;
  options: {value: T; label?: string}[];
  onValueChange: (value: T) => void;
  segmented?: boolean;
}

export function Dropdown<T extends string | number>({
  label,
  value,
  options,
  onValueChange,
  segmented,
}: DropdownProps<T>) {
  const intl = useIntl();
  const styles = useStyles(({theme}) => ({
    field: {
      minHeight: 54,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
      gap: 6,
    },
    label: {color: theme.text, fontSize: 16, flexShrink: 1},
    selected: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginLeft: 'auto',
      maxWidth: '100%',
    },
    value: {color: theme.link, fontSize: 16, fontWeight: '500', flexShrink: 1},
    segmentedField: {paddingVertical: 10, gap: 8},
    segments: {
      flexDirection: 'row',
      borderRadius: 12,
      backgroundColor: theme.background,
      padding: 3,
    },
    segment: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 44,
      paddingHorizontal: 4,
      borderRadius: 10,
    },
    active: {backgroundColor: theme.surface},
    pressed: {opacity: 0.56},
    backdrop: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: 'flex-end',
    },
    modal: {
      maxHeight: '90%',
      width: '94%',
      maxWidth: 520,
      alignSelf: 'center',
      marginBottom: 12,
      borderRadius: 14,
      backgroundColor: theme.surface,
      overflow: 'hidden',
    },
    options: {flexGrow: 0},
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 18,
      paddingVertical: 8,
      borderBottomColor: theme.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    title: {
      flex: 1,
      fontSize: 18,
      fontWeight: '600',
      color: theme.text,
      marginRight: 12,
    },
    cancel: {minHeight: 44, justifyContent: 'center'},
    option: {
      minHeight: 54,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    checked: {backgroundColor: theme.accentSoft},
  }));

  const theme = useTheme();
  const [opened, setOpened] = useState(false);
  const selected = options.find(item => item.value === value);
  const selectedText = selected?.label ?? String(value);
  const close = () => setOpened(false);

  if (segmented) {
    return (
      <View style={styles.segmentedField}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.segments}>
          {options.map(item => (
            <Pressable
              key={item.value}
              accessibilityRole="radio"
              accessibilityLabel={label + ', ' + (item.label ?? item.value)}
              accessibilityState={{checked: item.value === value}}
              style={({pressed}) => [
                styles.segment,
                item.value === value && styles.active,
                pressed && styles.pressed,
              ]}
              onPress={() => onValueChange(item.value)}>
              <Text style={item.value === value ? styles.value : styles.label}>
                {item.label ?? item.value}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{text: selectedText}}
        accessibilityState={{expanded: opened}}
        style={({pressed}) => [styles.field, pressed && styles.pressed]}
        onPress={() => {
          Keyboard.dismiss();
          setOpened(true);
        }}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.selected}>
          <Text style={styles.value}>{selectedText}</Text>
          <IconOutline name="right" size={14} color={theme.muted} />
        </View>
      </Pressable>
      {opened && (
        <Modal
          transparent
          animationType="fade"
          presentationStyle="overFullScreen"
          supportedOrientations={['portrait', 'landscape']}
          onRequestClose={close}>
          <SafeAreaView style={styles.backdrop} onAccessibilityEscape={close}>
            <Pressable
              accessible={false}
              style={StyleSheet.absoluteFill}
              onPress={close}
            />
            <View style={styles.modal} accessibilityViewIsModal>
              <View style={styles.header}>
                <Text accessibilityRole="header" style={styles.title}>
                  {label}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={close}
                  style={({pressed}) => [
                    styles.cancel,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.value}>
                    {intl.formatMessage(messages['action.cancel'])}
                  </Text>
                </Pressable>
              </View>
              <ScrollView style={styles.options}>
                {options.map(item => (
                  <Pressable
                    key={item.value}
                    accessibilityRole="radio"
                    accessibilityState={{checked: item.value === value}}
                    style={({pressed}) => [
                      styles.option,
                      item.value === value && styles.checked,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      close();
                      onValueChange(item.value);
                    }}>
                    <Text style={styles.label}>{item.label ?? item.value}</Text>
                    {item.value === value && (
                      <IconOutline name="check" color={theme.link} size={18} />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}
