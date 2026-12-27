import {useEffect, useRef} from 'react';
import {useIntl} from 'react-intl';
import {Platform, ToastAndroid} from 'react-native';
import {useAppSelector} from '../../store/store';
import {navigateToMenuItem, settingsMenuItem} from '../menu/Menu';
import {messages} from './messages';
import {selectServer} from '../../store/settings';

export const useNoServer = () => {
  const server = useAppSelector(selectServer);
  const intl = useIntl();
  const shown = useRef(false);

  useEffect(() => {
    if (server.host) {
      shown.current = false;
    } else if (!shown.current) {
      shown.current = true;
      navigateToMenuItem(settingsMenuItem)();
      if (Platform.OS === 'android') {
        ToastAndroid.showWithGravity(
          intl.formatMessage(messages['toast.noServerData']),
          ToastAndroid.LONG,
          ToastAndroid.TOP,
        );
      }
    }
  }, [server, intl]);
};
