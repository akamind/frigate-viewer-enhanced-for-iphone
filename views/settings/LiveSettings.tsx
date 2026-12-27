import React from 'react';
import {Switch, Text} from 'react-native';
import {useFormikContext} from 'formik';
import {IntlShape, useIntl} from 'react-intl';
import * as yup from 'yup';
import {Dropdown} from '../../components/forms/Dropdown';
import {Input} from '../../components/forms/Input';
import {Label} from '../../components/forms/Label';
import {Section} from '../../components/forms/Section';
import {useStyles} from '../../helpers/colors';
import {makeMessages} from '../../helpers/locale';
import {DEFAULT_LIVE, LiveSettings} from '../../store/settings';

const messages = makeMessages('settings.live', {
  title: 'Live view',
  mode: 'Connection',
  auto: 'Automatic',
  autoHelp:
    'Automatic starts with RTSP on a local IP, .local name or custom RTSP host. For other addresses it starts with MSE over the Frigate connection. JPEG is the last option.',
  fallback: 'If the stream fails, live view switches to JPEG images.',
  jpegHelp: 'Show updated images from Frigate without using go2rtc.',
  stream:
    'The app uses the first live stream configured for the camera or its camera name. MSE is useful with HTTPS proxies.',
  prepare: 'Prepare video on the dashboard',
  prepareHelp:
    'The app connects to up to 2 visible cameras with sound muted so live video opens faster. This may use more data and battery.',
  host: 'RTSP host (optional)',
  port: 'RTSP port',
  rtspHelp:
    'Leave the host blank to use the Frigate server address. RTSP does not use your Frigate API credentials.',
  invalidHost:
    'Enter only a host name or IP address. Put IPv6 addresses in brackets.',
  invalidPort: 'Enter a port from 1 to 65535, or leave it blank for 8554.',
});

const modes: LiveSettings['mode'][] = ['auto', 'rtsp', 'webrtc', 'mse', 'jpeg'];
const usesRTSP = (mode: LiveSettings['mode']) =>
  mode === 'auto' || mode === 'rtsp';

export const liveFields = (live: LiveSettings = DEFAULT_LIVE) => ({
  mode: modes.includes(live.mode) ? live.mode : DEFAULT_LIVE.mode,
  prepare: live.prepare !== false,
  rtspHost: live.rtspHost ?? '',
  rtspPort: String(live.rtspPort ?? DEFAULT_LIVE.rtspPort),
});

type LiveFields = ReturnType<typeof liveFields>;

// Accept a bare host, never a URL, user info or an embedded port.
function validHost(value: string) {
  if (!value) return true;
  if (value.startsWith('[') && value.endsWith(']')) {
    const halves = value.slice(1, -1).split('::');
    const parts = halves.flatMap(half => (half ? half.split(':') : []));
    return (
      (halves.length === 1
        ? parts.length === 8
        : halves.length === 2 && parts.length < 8) &&
      parts.every(part => /^[\da-f]{1,4}$/i.test(part))
    );
  }
  if (/^[\d.]+$/.test(value)) {
    const octets = value.split('.');
    return (
      octets.length === 4 &&
      octets.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255)
    );
  }
  return (
    value.length <= 253 &&
    value
      .replace(/\.$/, '')
      .split('.')
      .every(part => /^[a-z\d](?:[a-z\d_-]{0,61}[a-z\d])?$/i.test(part))
  );
}

const validPort = (value: string) =>
  !value ||
  (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 65535);

export const liveSchema = (intl: IntlShape) =>
  yup.object({
    mode: yup.string().required().oneOf(modes),
    prepare: yup.boolean(),
    rtspHost: yup
      .string()
      .trim()
      .test(
        'rtspHost',
        intl.formatMessage(messages.invalidHost),
        (value, context) =>
          !usesRTSP(context.parent.mode) || validHost(value ?? ''),
      ),
    rtspPort: yup
      .string()
      .trim()
      .test(
        'rtspPort',
        intl.formatMessage(messages.invalidPort),
        (value, context) =>
          !usesRTSP(context.parent.mode) || validPort(value ?? ''),
      ),
  });

export function saveLive(
  fields: LiveFields,
  previous: LiveSettings = DEFAULT_LIVE,
): LiveSettings {
  // A disabled RTSP field may have an incomplete edit. Keep its last saved value.
  const host = fields.rtspHost.trim();
  const port = fields.rtspPort.trim();
  const rtspHost = validHost(host) ? host : previous.rtspHost;
  return {
    mode: fields.mode,
    prepare: fields.prepare,
    ...(rtspHost ? {rtspHost} : {}),
    rtspPort: validPort(port)
      ? Number(port) || DEFAULT_LIVE.rtspPort
      : previous.rtspPort,
  };
}

export function LiveSettingsSection() {
  const {formatMessage: t} = useIntl();
  const {values, handleChange, handleBlur, errors, touched, setFieldValue} =
    useFormikContext<{
      host: string;
      live: LiveFields;
    }>();
  const {mode, rtspHost, rtspPort} = values.live;
  const styles = useStyles(({theme}) => ({
    hint: {fontSize: 14, lineHeight: 20, color: theme.muted, paddingBottom: 10},
  }));
  return (
    <Section header={t(messages.title)}>
      <Dropdown
        label={t(messages.mode)}
        value={mode}
        options={[
          {value: 'auto', label: t(messages.auto)},
          {value: 'rtsp', label: 'RTSP'},
          {value: 'webrtc', label: 'WebRTC'},
          {value: 'mse', label: 'MSE'},
          {value: 'jpeg', label: 'JPEG'},
        ]}
        onValueChange={handleChange('live.mode')}
      />
      <Text style={styles.hint}>
        {t(
          mode === 'auto'
            ? messages.autoHelp
            : mode === 'jpeg'
            ? messages.jpegHelp
            : messages.fallback,
        )}
      </Text>
      {mode !== 'jpeg' && (
        <>
          <Text style={styles.hint}>{t(messages.stream)}</Text>
          <Label inline text={t(messages.prepare)}>
            <Switch
              testID="server-live-prepare"
              accessibilityLabel={t(messages.prepare)}
              value={values.live.prepare}
              onValueChange={value => {
                void setFieldValue('live.prepare', value);
              }}
            />
          </Label>
          <Text style={styles.hint}>{t(messages.prepareHelp)}</Text>
        </>
      )}
      {usesRTSP(mode) && (
        <>
          <Label
            text={t(messages.host)}
            touched={touched.live?.rtspHost}
            error={errors.live?.rtspHost}>
            <Input
              testID="server-rtsp-host"
              accessibilityLabel={t(messages.host)}
              value={rtspHost}
              placeholder={values.host.trim() || '192.168.1.10'}
              keyboardType="url"
              onBlur={handleBlur('live.rtspHost')}
              onChangeText={handleChange('live.rtspHost')}
            />
          </Label>
          <Label
            text={t(messages.port)}
            touched={touched.live?.rtspPort}
            error={errors.live?.rtspPort}>
            <Input
              testID="server-rtsp-port"
              accessibilityLabel={t(messages.port)}
              value={rtspPort}
              placeholder={String(DEFAULT_LIVE.rtspPort)}
              keyboardType="number-pad"
              onBlur={handleBlur('live.rtspPort')}
              onChangeText={handleChange('live.rtspPort')}
            />
          </Label>
          <Text style={styles.hint}>{t(messages.rtspHelp)}</Text>
        </>
      )}
    </Section>
  );
}
