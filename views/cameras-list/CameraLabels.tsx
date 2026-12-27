import React, {FC} from 'react';
import {useIntl} from 'react-intl';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {IconOutline} from '@ant-design/icons-react-native';
import {selectAvailableLabels} from '../../store/events';
import {useAppSelector} from '../../store/store';
import {useStyles, useTheme} from '../../helpers/colors';
import {ui} from '../../helpers/ui';
import {messages} from './messages';
import {LastEvent} from './LastEvent';

interface CameraLabelsProps {
  cameraName: string;
  onDismiss: () => void;
  onEvents: (label?: string) => void;
}

export const CameraLabels: FC<CameraLabelsProps> = ({
  cameraName,
  onDismiss,
  onEvents,
}) => {
  const labels = useAppSelector(selectAvailableLabels);
  const intl = useIntl();
  const theme = useTheme();
  const styles = useStyles(({theme}) => ({
    backdrop: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.overlay,
      padding: 16,
    },
    panel: {
      backgroundColor: theme.surface,
      width: '100%',
      maxWidth: 480,
      maxHeight: '85%',
      padding: 16,
      borderRadius: 16,
    },
    header: {flexDirection: 'row', alignItems: 'center'},
    name: {flex: 1, color: theme.text, fontSize: 19, fontWeight: '600'},
    close: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    section: {
      fontWeight: '600',
      fontSize: 14,
      color: theme.muted,
      marginVertical: 10,
    },
    labels: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
    chip: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: theme.accentSoft,
    },
    label: {fontWeight: '600', color: theme.link},
  }));

  return (
    <Modal transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
        />
        <View style={styles.panel}>
          <View style={styles.header}>
            <Text style={styles.name}>{cameraName}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={intl.formatMessage(ui.close)}
              style={styles.close}
              onPress={onDismiss}>
              <IconOutline name="close" size={20} color={theme.muted} />
            </Pressable>
          </View>
          <ScrollView>
            <Text style={styles.section}>
              {intl.formatMessage(messages.lastEvent)}
            </Text>
            <LastEvent cameraName={cameraName} onPress={() => onEvents()} />
            {labels.length > 0 && (
              <>
                <Text style={styles.section}>
                  {intl.formatMessage(messages.labels)}
                </Text>
                <View style={styles.labels}>
                  {labels.map(label => (
                    <Pressable
                      key={label}
                      accessibilityRole="button"
                      style={styles.chip}
                      onPress={() => onEvents(label)}>
                      <Text style={styles.label}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};
