import {Formik} from 'formik';
import React, {useMemo} from 'react';
import {useIntl} from 'react-intl';
import {Keyboard, Platform, Pressable, Text} from 'react-native';
import {Navigation, NavigationFunctionComponent} from 'react-native-navigation';
import * as yup from 'yup';
import {Dropdown} from '../../components/forms/Dropdown';
import {FormScreen} from '../../components/forms/FormScreen';
import {Input} from '../../components/forms/Input';
import {Label} from '../../components/forms/Label';
import {Section} from '../../components/forms/Section';
import {emptyServer, Server} from '../../store/settings';
import {messages} from './messages';
import {useStyles} from '../../helpers/colors';
import {
  LiveSettingsSection,
  liveFields,
  liveSchema,
  saveLive,
} from './LiveSettings';

interface ServerProps {
  server?: Server;
  onSubmit: (server: Server) => void;
}

type ServerFields = Omit<Server, 'port' | 'live'> & {
  port: string;
  live: ReturnType<typeof liveFields>;
};

export const ServerForm: NavigationFunctionComponent<ServerProps> = ({
  componentId,
  server,
  onSubmit,
}) => {
  const styles = useStyles(({theme}) => ({
    demoButton: {minHeight: 48, justifyContent: 'center', alignItems: 'center'},
    demoText: {color: theme.link, fontSize: 16, fontWeight: '500'},
    pressed: {opacity: 0.55},
  }));
  const intl = useIntl();
  const initial = server ?? emptyServer();

  const validationSchema = useMemo(() => {
    const required = intl.formatMessage(messages['error.required']);
    const invalidHost = intl.formatMessage({
      id: 'settings.server.error.host',
      defaultMessage: 'Enter only an IP address or host name.',
    });
    const invalidPort = intl.formatMessage({
      id: 'settings.server.error.port',
      defaultMessage: 'Enter a port from 1 to 65535, or leave it empty.',
    });
    return yup.object({
      ...(Platform.OS === 'ios' ? {live: liveSchema(intl)} : {}),
      protocol: yup
        .string()
        .required(required)
        .oneOf(['http', 'https'], required),
      host: yup
        .string()
        .trim()
        .required(required)
        .matches(
          /^(?:[a-z\d_\-\u0080-\uffff]+(?:\.[a-z\d_\-\u0080-\uffff]+)*\.?|\[[\da-f:]+\])$/i,
          {
            message: invalidHost,
            excludeEmptyString: true,
          },
        ),
      port: yup
        .string()
        .trim()
        .test(
          'port',
          invalidPort,
          value =>
            !value ||
            (/^\d+$/.test(value) &&
              Number(value) >= 1 &&
              Number(value) <= 65535),
        ),
      path: yup
        .string()
        .trim()
        .matches(
          /^[^?#\s]*$/,
          intl.formatMessage({
            id: 'settings.server.error.path',
            defaultMessage: 'Use a path without query parameters.',
          }),
        ),
      auth: yup
        .string()
        .required(required)
        .oneOf(['none', 'basic', 'frigate'], required),
      credentials: yup.object().when('auth', {
        is: (auth: Server['auth']) => auth === 'basic' || auth === 'frigate',
        then: () =>
          yup.object({
            username: yup.string().trim().required(required),
            password: yup.string().required(required),
          }),
      }),
    });
  }, [intl]);

  const cancel = () => {
    Keyboard.dismiss();
    return Navigation.dismissModal(componentId);
  };

  const save = ({live, ...fields}: ServerFields) => {
    onSubmit({
      ...fields,
      live: Platform.OS === 'ios' ? saveLive(live, initial.live) : initial.live,
      host: fields.host.trim(),
      // buildServerUrl omits the port when the protocol default is requested.
      port: Number(fields.port),
      path: fields.path.trim().replace(/^\/+|\/+$/g, ''),
      credentials:
        fields.auth === 'none'
          ? emptyServer().credentials
          : {
              ...fields.credentials,
              username: fields.credentials.username.trim(),
            },
    });
    return Navigation.dismissModal(componentId);
  };

  const host = intl.formatMessage(messages['server.host.label']);
  const port = intl.formatMessage(messages['server.port.label']);
  const path = intl.formatMessage(messages['server.path.label']);
  const username = intl.formatMessage(messages['server.username.label']);
  const password = intl.formatMessage(messages['server.password.label']);

  return (
    <Formik<ServerFields>
      initialValues={{
        ...initial,
        live: liveFields(initial.live),
        port: initial.port ? String(initial.port) : '',
        path: initial.path ?? '',
        credentials: initial.credentials ?? emptyServer().credentials,
      }}
      validationSchema={validationSchema}
      onSubmit={save}>
      {({
        values,
        handleBlur,
        handleChange,
        handleSubmit,
        setValues,
        errors,
        touched,
        isSubmitting,
      }) => (
        <FormScreen
          testID="server"
          title={intl.formatMessage(messages['server.header'])}
          onCancel={cancel}
          onSave={() => handleSubmit()}
          saveDisabled={isSubmitting}>
          <Section
            header={intl.formatMessage(messages['server.address.header'])}>
            <Dropdown
              segmented
              label={intl.formatMessage(messages['server.protocol.label'])}
              value={values.protocol}
              options={[
                {value: 'http', label: 'HTTP'},
                {value: 'https', label: 'HTTPS'},
              ]}
              onValueChange={handleChange('protocol')}
            />
            <Label
              text={host}
              touched={touched.host}
              error={errors.host}
              required>
              <Input
                testID="server-host"
                accessibilityLabel={host}
                value={values.host}
                placeholder="192.168.1.10"
                onBlur={handleBlur('host')}
                onChangeText={handleChange('host')}
                keyboardType="url"
              />
            </Label>
            <Label text={port} touched={touched.port} error={errors.port}>
              <Input
                testID="server-port"
                accessibilityLabel={port}
                value={values.port}
                placeholder={values.protocol === 'https' ? '443' : '80'}
                onBlur={handleBlur('port')}
                onChangeText={handleChange('port')}
                keyboardType="number-pad"
              />
            </Label>
            <Label text={path} touched={touched.path} error={errors.path}>
              <Input
                testID="server-path"
                accessibilityLabel={path}
                value={values.path}
                placeholder="/"
                onBlur={handleBlur('path')}
                onChangeText={handleChange('path')}
                keyboardType="url"
              />
            </Label>
            {!server && (
              <Pressable
                accessibilityRole="button"
                testID="server-demo"
                style={({pressed}) => [
                  styles.demoButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  Keyboard.dismiss();
                  setValues({
                    ...emptyServer(),
                    live: liveFields(),
                    host: 'demo.frigate.video',
                    port: '',
                  });
                }}>
                <Text style={styles.demoText}>
                  {intl.formatMessage(messages['server.useDemoServerButton'])}
                </Text>
              </Pressable>
            )}
          </Section>
          <Section header={intl.formatMessage(messages['server.auth.header'])}>
            <Dropdown
              label={intl.formatMessage(messages['server.auth.label'])}
              value={values.auth}
              options={[
                {
                  value: 'none',
                  label: intl.formatMessage(
                    messages['server.auth.option.none'],
                  ),
                },
                {value: 'basic', label: 'Basic Auth'},
                {value: 'frigate', label: 'Frigate'},
              ]}
              onValueChange={handleChange('auth')}
            />
            {values.auth !== 'none' && (
              <>
                <Label
                  text={username}
                  touched={touched.credentials?.username}
                  error={errors.credentials?.username}
                  required>
                  <Input
                    testID="server-username"
                    accessibilityLabel={username}
                    value={values.credentials.username}
                    onBlur={handleBlur('credentials.username')}
                    onChangeText={handleChange('credentials.username')}
                    textContentType="username"
                  />
                </Label>
                <Label
                  text={password}
                  touched={touched.credentials?.password}
                  error={errors.credentials?.password}
                  required>
                  <Input
                    testID="server-password"
                    accessibilityLabel={password}
                    value={values.credentials.password}
                    onBlur={handleBlur('credentials.password')}
                    onChangeText={handleChange('credentials.password')}
                    textContentType="password"
                    secureTextEntry
                  />
                </Label>
              </>
            )}
          </Section>
          {Platform.OS === 'ios' && <LiveSettingsSection />}
        </FormScreen>
      )}
    </Formik>
  );
};
