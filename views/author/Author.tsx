import React from 'react';
import {useIntl} from 'react-intl';
import {Image, ImageStyle, Platform, Pressable, Text, View} from 'react-native';
import {NavigationFunctionComponent} from 'react-native-navigation';
import {ScrollView} from 'react-native-gesture-handler';
import {IconOutline} from '@ant-design/icons-react-native';
import {Screen} from '../../components/Screen';
import {palette, useStyles, useTheme} from '../../helpers/colors';
import {useMenu} from '../menu/menuHelpers';
import {BuyMeACoffee} from './BuyMeACoffee';
import {fork} from './fork';
import {messages} from './messages';
import {UsedLibs} from './UsedLibs';
import {useOpenLink} from './useOpenLink';

export const Author: NavigationFunctionComponent = ({componentId}) => {
  useMenu(componentId, 'author');
  const {formatMessage: t} = useIntl();
  const openLink = useOpenLink();
  const linkColor = useTheme().link;
  const styles = useStyles(({theme}) => ({
    wrapper: {flex: 1, backgroundColor: theme.background},
    content: {paddingBottom: 28},
    card: {
      backgroundColor: theme.surface,
      borderRadius: 16,
      marginHorizontal: 16,
      marginTop: 16,
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 4,
    },
    eyebrow: {fontSize: 14, fontWeight: '600', color: theme.link},
    title: {fontSize: 21, fontWeight: '700', color: theme.text, marginTop: 6},
    detail: {fontSize: 15, color: theme.muted, marginTop: 6, marginBottom: 14},
    row: {
      minHeight: 48,
      paddingVertical: 10,
      flexDirection: 'row',
      gap: 12,
      alignItems: 'center',
      borderTopWidth: 1,
      borderColor: theme.border,
    },
    pressed: {opacity: 0.55},
    link: {color: theme.link, fontSize: 16, fontWeight: '500', flex: 1},
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginBottom: 14,
      marginTop: 6,
    },
    logo: {
      width: 54,
      height: 54,
      borderRadius: 10,
      backgroundColor: palette.white,
    },
    brandText: {flex: 1},
  }));
  function link(id: string, title: string, url: string) {
    return (
      <Pressable
        testID={'author-' + id}
        accessibilityRole="link"
        onPress={openLink(url)}
        style={({pressed}) => [styles.row, pressed && styles.pressed]}>
        <Text style={styles.link}>{title}</Text>
        <IconOutline name="right" size={16} color={linkColor} />
      </Pressable>
    );
  }
  return (
    <Screen componentId={componentId} title={t(messages['topBar.title'])}>
      <ScrollView style={styles.wrapper} contentContainerStyle={styles.content}>
        {Platform.OS === 'ios' && (
          <View style={styles.card}>
            <Text style={styles.eyebrow}>
              {t(messages['fork.label'])} · {fork.version}
            </Text>
            <Text accessibilityRole="header" style={styles.title}>
              {fork.name}
            </Text>
            <Text style={styles.detail}>
              {t(messages['fork.by'], {name: fork.maintainer})}
            </Text>
            {link('fork', t(messages['fork.github']), fork.repository)}
            {link(
              'changes',
              t(messages['fork.changes']),
              fork.repository + '/releases/tag/v' + fork.version,
            )}
          </View>
        )}
        <View style={styles.card}>
          <Text style={styles.eyebrow}>{t(messages['original.label'])}</Text>
          <View style={styles.brand}>
            <Image
              source={require('./sp-engineering-logo.png')}
              resizeMode="contain"
              style={styles.logo as ImageStyle}
            />
            <View style={styles.brandText}>
              <Text accessibilityRole="header" style={styles.title}>
                Viewer for Frigate
              </Text>
              <Text style={styles.detail}>SP engineering</Text>
            </View>
          </View>
          {link(
            'original',
            t(messages['original.github']),
            'https://github.com/sp-engineering/frigate-viewer',
          )}
          {link(
            'profile',
            'SP engineering · GitHub',
            'https://github.com/sp-engineering',
          )}
          {link(
            'contact',
            'szymon@piwowarczyk.net',
            'mailto:szymon@piwowarczyk.net',
          )}
        </View>
        <BuyMeACoffee
          onPress={openLink('https://www.buymeacoffee.com/sp.engineering')}
        />
        <UsedLibs />
      </ScrollView>
    </Screen>
  );
};
