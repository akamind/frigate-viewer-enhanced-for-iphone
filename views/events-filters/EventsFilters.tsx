import React, {FC, useState} from 'react';
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {useIntl} from 'react-intl';
import {useAppDispatch, useAppSelector} from '../../store/store';
import {
  selectAvailable,
  selectFilters,
  applyEventFilters,
} from '../../store/events';
import {useTheme} from '../../helpers/colors';
import {ui} from '../../helpers/ui';
import {messages} from './messages';
import {ActionButton, IconButton} from '../../components/Screen';

interface Props {
  viewedCameraNames?: string[];
  retained?: boolean;
  close: () => void;
}
export const EventsFilters: FC<Props> = ({
  viewedCameraNames,
  retained,
  close,
}) => {
  const available = useAppSelector(selectAvailable);
  const filters = useAppSelector(selectFilters);
  const [draft, setDraft] = useState(filters);
  const theme = useTheme();
  const {formatMessage: t} = useIntl();
  const dispatch = useAppDispatch();
  const apply = () => {
    dispatch(applyEventFilters(draft));
    close();
  };
  const clear = () =>
    setDraft({
      cameras: viewedCameraNames ? filters.cameras : [],
      zones: [],
      labels: [],
      retained: retained ? filters.retained : false,
    });
  return (
    <Modal
      visible
      transparent={false}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={close}>
      <SafeAreaView style={{flex: 1, backgroundColor: theme.surface}}>
        <View style={s.head}>
          <IconButton label={t(ui.close)} name="close" onPress={close} />
          <Text style={[s.title, {color: theme.text}]}>{t(ui.filter)}</Text>
          <Pressable accessibilityRole="button" style={s.clear} onPress={clear}>
            <Text style={[s.button, {color: theme.link}]}>{t(ui.clear)}</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={s.content}>
          {(['cameras', 'labels', 'zones'] as const).map(key => {
            const locked = key === 'cameras' && viewedCameraNames;
            const entries =
              locked || Array.from(new Set([...available[key], ...draft[key]]));
            if (!entries.length) return null;
            return (
              <View key={key}>
                <Text style={[s.section, {color: theme.text}]}>
                  {t(messages[`${key}.title` as const])}
                </Text>
                <View style={s.chips}>
                  {entries.map(item => {
                    const values = draft[key];
                    const checked = !!locked || values.includes(item);
                    return (
                      <Pressable
                        key={item}
                        disabled={!!locked}
                        accessibilityRole="checkbox"
                        accessibilityState={{checked, disabled: !!locked}}
                        onPress={() =>
                          setDraft({
                            ...draft,
                            [key]: checked
                              ? values.filter(v => v !== item)
                              : [...values, item],
                          })
                        }
                        style={({pressed}) => [
                          s.chip,
                          {
                            opacity: pressed ? 0.65 : 1,
                            backgroundColor: checked
                              ? theme.accentSoft
                              : theme.background,
                            borderColor: checked ? theme.link : theme.border,
                          },
                        ]}>
                        <Text
                          style={[
                            s.button,
                            {color: checked ? theme.link : theme.text},
                          ]}>
                          {checked ? '✓  ' : ''}
                          {item}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
          {!retained && (
            <View style={[s.switch, {borderColor: theme.border}]}>
              <Text style={[s.section, {color: theme.text, flex: 1}]}>
                {t(messages['miscellaneous.retained.label'])}
              </Text>
              <Switch
                value={draft.retained}
                accessibilityLabel={t(messages['miscellaneous.retained.label'])}
                onValueChange={value => setDraft({...draft, retained: value})}
              />
            </View>
          )}
        </ScrollView>
        <View style={s.apply}>
          <ActionButton
            testID="apply-filters"
            label={t(ui.apply)}
            onPress={apply}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
};
const s = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  title: {flex: 1, fontSize: 21, fontWeight: '700', marginLeft: 8},
  clear: {minHeight: 44, justifyContent: 'center', paddingHorizontal: 12},
  content: {paddingHorizontal: 20, gap: 24, paddingBottom: 30, paddingTop: 10},
  section: {fontSize: 17, fontWeight: '600'},
  chips: {flexDirection: 'row', gap: 9, flexWrap: 'wrap', marginTop: 12},
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 13,
    justifyContent: 'center',
  },
  switch: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  button: {fontSize: 15, fontWeight: '500'},
  apply: {paddingVertical: 12},
});
