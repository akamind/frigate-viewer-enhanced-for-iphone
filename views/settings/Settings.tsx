import {IconOutline} from '@ant-design/icons-react-native';
import {Formik, FormikProps} from 'formik';
import React, {useMemo, useRef} from 'react';
import {useIntl} from 'react-intl';
import {Keyboard, Platform, Pressable, Switch, Text} from 'react-native';
import {Navigation, NavigationFunctionComponent} from 'react-native-navigation';
import * as yup from 'yup';
import crashlytics from '@react-native-firebase/crashlytics';
import {Dropdown} from '../../components/forms/Dropdown';
import {FormScreen} from '../../components/forms/FormScreen';
import {Input} from '../../components/forms/Input';
import {Label} from '../../components/forms/Label';
import {Section} from '../../components/forms/Section';
import {useTheme, useStyles} from '../../helpers/colors';
import {logDiagnostic} from '../../helpers/diagnostics';
import {ui} from '../../helpers/ui';
import {
  ISettings,
  saveSettings,
  selectSettings,
  Server,
} from '../../store/settings';
import {useAppDispatch, useAppSelector} from '../../store/store';
import {MessageKey, messages} from './messages';
import {ServerItem} from './ServerItem';

type SettingsFields = Omit<ISettings, 'cameras'> & {
  cameras: Omit<ISettings['cameras'], 'refreshFrequency'> & {
    refreshFrequency: string;
  };
};

const columns = [{value: 1}, {value: 2}, {value: 3}];
const frequency = (input: string) => Number(input.trim().replace(',', '.'));

export const Settings: NavigationFunctionComponent = ({componentId}) => {
  const styles = useStyles(({theme}) => ({
    tip: {fontSize: 14, lineHeight: 20, color: theme.muted, paddingBottom: 10},
    serverHint: {
      fontSize: 15,
      lineHeight: 21,
      color: theme.muted,
      marginTop: 12,
    },
    add: {
      marginVertical: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.accentSoft,
      borderRadius: 12,
      minHeight: 48,
      gap: 9,
    },
    addText: {
      color: theme.link,
      fontSize: 16,
      fontWeight: '600',
      flexShrink: 1,
    },
    pressed: {opacity: 0.55},
  }));
  const theme = useTheme();
  const formRef = useRef<FormikProps<SettingsFields>>(null);
  const current = useAppSelector(selectSettings);
  const dispatch = useAppDispatch();
  const intl = useIntl();
  const text = (key: MessageKey) => intl.formatMessage(messages[key]);
  const regions = useMemo(
    () =>
      Object.keys(messages)
        .filter(key => key.startsWith('locale.region.option.'))
        .map(key => ({
          value: key.slice('locale.region.option.'.length),
          label: intl.formatMessage(messages[key as MessageKey]),
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [intl],
  );

  const schema = useMemo(() => {
    const required = intl.formatMessage(messages['error.required']);
    const invalidFrequency = intl.formatMessage({
      id: 'settings.error.frequency',
      defaultMessage: 'Enter an interval of at least 1 second.',
    });
    const columnCount = yup
      .number()
      .required(required)
      .oneOf([1, 2, 3], required);
    return yup.object({
      servers: yup
        .array()
        .min(1, intl.formatMessage(messages['servers.error.noServer'])),
      locale: yup.object({
        region: yup.string().required(required),
        datesDisplay: yup
          .string()
          .required(required)
          .oneOf(['descriptive', 'numeric'], required),
      }),
      app: yup.object({
        colorScheme: yup
          .string()
          .required(required)
          .oneOf(['auto', 'light', 'dark'], required),
      }),
      cameras: yup.object({
        refreshFrequency: yup
          .string()
          .trim()
          .required(required)
          .test(
            'interval',
            invalidFrequency,
            value =>
              !!value &&
              /^\d+([.,]\d+)?$/.test(value) &&
              Number.isFinite(frequency(value)) &&
              frequency(value) >= 1,
          ),
        numColumns: columnCount,
        ...(Platform.OS !== 'ios' && {
          actionWhenPressed: yup
            .string()
            .required(required)
            .oneOf(['events', 'preview'], required),
        }),
      }),
      events: yup.object({
        numColumns: columnCount,
        photoPreference: yup
          .string()
          .required(required)
          .oneOf(['snapshot', 'thumbnail'], required),
      }),
    });
  }, [intl]);

  const close = () => {
    Keyboard.dismiss();
    return Navigation.dismissModal(componentId);
  };

  const save = (settings: SettingsFields) => {
    if (Platform.OS !== 'ios') {
      crashlytics().setCrashlyticsCollectionEnabled(
        settings.app.sendCrashReports,
      );
    }
    dispatch(
      saveSettings({
        ...settings,
        cameras: {
          ...settings.cameras,
          refreshFrequency: frequency(settings.cameras.refreshFrequency),
        },
      }),
    );
    logDiagnostic('settings.saved', {count: settings.servers.length});
    return close();
  };

  const openServer = (server?: Server, index?: number) => {
    Keyboard.dismiss();
    Navigation.showModal({
      component: {
        name: 'ServerForm',
        passProps: {
          server,
          onSubmit: (updated: Server) => {
            const form = formRef.current;
            if (!form) {
              return;
            }
            const servers = [...form.values.servers];
            servers[index ?? servers.length] = updated;
            form.setFieldValue('servers', servers);
          },
        },
      },
    });
  };

  return (
    <Formik<SettingsFields>
      initialValues={{
        ...current,
        cameras: {
          ...current.cameras,
          refreshFrequency: String(current.cameras.refreshFrequency),
        },
      }}
      validationSchema={schema}
      onSubmit={save}
      innerRef={formRef}>
      {({
        values,
        handleBlur,
        handleChange,
        handleSubmit,
        setFieldValue,
        errors,
        touched,
        isSubmitting,
      }) => (
        <FormScreen
          testID="settings"
          title={text('topBar.title')}
          onCancel={close}
          onSave={() => handleSubmit()}
          saveDisabled={isSubmitting || values.servers.length === 0}>
          <Section header={text('server.header')}>
            {values.servers.map((server, i) => (
              <ServerItem
                key={i}
                server={server}
                onPress={() => openServer(server, i)}
                onRemovePress={() =>
                  setFieldValue(
                    'servers',
                    values.servers.filter((_, index) => index !== i),
                  )
                }
              />
            ))}
            {values.servers.length === 0 && (
              <>
                <Text style={styles.serverHint}>
                  {intl.formatMessage(ui.noServer)}
                </Text>
                <Pressable
                  testID="settings-add-server"
                  accessibilityRole="button"
                  style={({pressed}) => [styles.add, pressed && styles.pressed]}
                  onPress={() => openServer()}>
                  <IconOutline name="plus" size={18} color={theme.link} />
                  <Text style={styles.addText}>
                    {intl.formatMessage({
                      id: 'settings.action.addServer',
                      defaultMessage: 'Add server',
                    })}
                  </Text>
                </Pressable>
              </>
            )}
          </Section>
          <Section header={text('locale.header')}>
            <Dropdown
              label={text('locale.region.label')}
              value={values.locale.region}
              options={regions}
              onValueChange={handleChange('locale.region')}
            />
            <Dropdown
              label={text('locale.datesDisplay.label')}
              value={values.locale.datesDisplay}
              options={[
                {
                  value: 'descriptive',
                  label: text('locale.datesDisplay.option.descriptive'),
                },
                {
                  value: 'numeric',
                  label: text('locale.datesDisplay.option.numeric'),
                },
              ]}
              onValueChange={handleChange('locale.datesDisplay')}
            />
          </Section>
          <Section header={text('app.header')}>
            <Dropdown
              segmented
              label={text('app.colorScheme.label')}
              value={values.app.colorScheme}
              options={[
                {value: 'auto', label: text('app.colorScheme.option.auto')},
                {value: 'light', label: text('app.colorScheme.option.light')},
                {value: 'dark', label: text('app.colorScheme.option.dark')},
              ]}
              onValueChange={handleChange('app.colorScheme')}
            />
            {Platform.OS !== 'ios' && (
              <Label inline text={text('app.sendCrashReports.label')}>
                <Switch
                  accessibilityLabel={text('app.sendCrashReports.label')}
                  value={values.app.sendCrashReports}
                  onValueChange={value => {
                    setFieldValue('app.sendCrashReports', value);
                  }}
                />
              </Label>
            )}
          </Section>
          <Section header={text('cameras.header')}>
            <Label
              text={text('cameras.imageRefreshFrequency.label')}
              touched={touched.cameras?.refreshFrequency}
              error={errors.cameras?.refreshFrequency}>
              <Input
                accessibilityLabel={text('cameras.imageRefreshFrequency.label')}
                value={values.cameras.refreshFrequency}
                onBlur={handleBlur('cameras.refreshFrequency')}
                onChangeText={handleChange('cameras.refreshFrequency')}
                keyboardType="decimal-pad"
              />
            </Label>
            <Label inline text={text('cameras.liveView.label')}>
              <Switch
                accessibilityLabel={text('cameras.liveView.label')}
                value={values.cameras.liveView}
                onValueChange={value => {
                  setFieldValue('cameras.liveView', value);
                }}
              />
            </Label>
            <Text style={styles.tip}>
              {text('cameras.liveView.disclaimer')}
            </Text>
            <Dropdown
              segmented
              label={text('cameras.numberOfColumns.label')}
              value={values.cameras.numColumns}
              options={columns}
              onValueChange={value =>
                setFieldValue('cameras.numColumns', value)
              }
            />
            {Platform.OS !== 'ios' && (
              <Dropdown
                label={text('cameras.actionWhenPressed.label')}
                value={values.cameras.actionWhenPressed}
                options={[
                  {
                    value: 'events',
                    label: text('cameras.actionWhenPressed.option.events'),
                  },
                  {
                    value: 'preview',
                    label: text('cameras.actionWhenPressed.option.preview'),
                  },
                ]}
                onValueChange={handleChange('cameras.actionWhenPressed')}
              />
            )}
          </Section>
          <Section header={text('events.header')}>
            <Dropdown
              segmented
              label={text('events.numberOfColumns.label')}
              value={values.events.numColumns}
              options={columns}
              onValueChange={value => setFieldValue('events.numColumns', value)}
            />
            <Dropdown
              label={text('events.photoPreference.label')}
              value={values.events.photoPreference}
              options={[
                {
                  value: 'snapshot',
                  label: text('events.photoPreference.option.snapshot'),
                },
                {
                  value: 'thumbnail',
                  label: text('events.photoPreference.option.thumbnail'),
                },
              ]}
              onValueChange={handleChange('events.photoPreference')}
            />
            <Label
              inline
              text={text('events.lockLandscapePlaybackOrientation.label')}>
              <Switch
                accessibilityLabel={text(
                  'events.lockLandscapePlaybackOrientation.label',
                )}
                value={values.events.lockLandscapePlaybackOrientation}
                onValueChange={value => {
                  setFieldValue(
                    'events.lockLandscapePlaybackOrientation',
                    value,
                  );
                }}
              />
            </Label>
          </Section>
        </FormScreen>
      )}
    </Formik>
  );
};
