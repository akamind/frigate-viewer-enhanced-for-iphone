import {useCallback} from 'react';
import {useIntl} from 'react-intl';
import {Alert, Linking} from 'react-native';
import {messages} from './messages';

export const useOpenLink = () => {
  const intl = useIntl();
  return useCallback(
    (url: string) => async () => {
      try {
        await Linking.openURL(url);
      } catch {
        Alert.alert(intl.formatMessage(messages['error.cantOpenLink']));
      }
    },
    [intl],
  );
};
