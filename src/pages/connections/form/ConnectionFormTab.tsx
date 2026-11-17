import React, { useEffect, useState } from 'react';
import { css, cx } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Alert, Combobox, ComboboxOption, Field, Input, RadioButtonGroup, Switch, TextLink, useStyles2 } from '@grafana/ui';
import type { ThingFormScene } from 'pages/things/form/ThingFormScene';
import {
  AddButton,
  FormLayout,
  FormSection,
  getFormLayoutStyles,
  JsonEditor,
  ModeSwitch,
  RemoveButton,
  removeAt,
  replaceAt,
  useFormJsonSync,
} from 'components/forms';
import {
  buildConnectionThing,
  CONNECTION_ID_PREFIX,
  ConnectionFormFields,
  ConnectionSetting,
  emptyConnectionFields,
  jsonIssue,
  MQTT_PROTOCOLS,
  MQTT_TOPIC_PATTERN,
  newKafkaAddress,
  newMqttUrl,
  newSetting,
  parseConnectionThing,
  parseSettingValue,
  SETTING_TYPES,
  SettingType,
} from './connectionPayload';
import type { ConnectionFormDraft } from './ConnectionFormScene';
import { ConnectionPreview } from './ConnectionPreview';

type InputKind = 'mqtt' | 'kafka' | 'other';

const INPUT_KINDS: Array<{ kind: InputKind; title: string; description: string }> = [
  { kind: 'mqtt', title: 'MQTT broker', description: 'Subscribe to topics of one or more MQTT brokers.' },
  { kind: 'kafka', title: 'Kafka cluster', description: 'Consume Kafka topics with a consumer group.' },
  { kind: 'other', title: 'Other Benthos input', description: 'AMQP, NATS, HTTP… configured with its own settings.' },
];

const BENTHOS_INPUTS_DOCS = 'https://docs.redpanda.com/redpanda-connect/components/inputs/about/';
const SETTING_TYPE_OPTIONS = SETTING_TYPES.map((type) => ({ label: type, value: type }));
const SETTING_PLACEHOLDERS: Record<SettingType, string> = {
  string: 'Value',
  integer: 'e.g. 1024',
  double: 'e.g. 0.5',
  boolean: '',
  array: 'JSON, e.g. ["a", "b"]',
  map: 'JSON, e.g. {"key": "value"}',
};

const inputKindOf = (input: string): InputKind => (input === 'mqtt' || input === 'kafka' ? input : 'other');

/**
 * Thing Description of the form values to start the JSON editor with. Settings whose value does not
 * fit their type yet are left out instead of blocking the switch.
 */
function draftThingDescription(fields: ConnectionFormFields): string {
  const settings = fields.settings.filter((setting) => {
    try {
      parseSettingValue(setting);
      return Boolean(setting.key.trim());
    } catch {
      return false;
    }
  });
  return JSON.stringify(buildConnectionThing({ ...fields, settings }), null, 2);
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/**
 * Connection form: a guided form for MQTT, Kafka or any other Benthos input, or the whole Thing
 * Description as JSON. Switching to JSON starts from what the form describes; switching back keeps
 * the JSON whenever the form can show it.
 */
export const ConnectionFormTab = ({ model }: { model: ThingFormScene }) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getConnectionFormStyles) };
  const { error, jsonString } = model.useState();

  const [fields, setFields] = useState<ConnectionFormFields>(() => emptyConnectionFields('mqtt'));
  // The name typed for "Other" is kept while trying MQTT or Kafka, so going back does not lose it
  const [otherInput, setOtherInput] = useState('');
  const inputKind = inputKindOf(fields.input);
  const { inputMode, switchMode, discardModal } = useFormJsonSync({
    fields,
    toJson: draftThingDescription,
    fromJson: (json) => parseConnectionThing(parseJson(json)),
    jsonString,
    setJsonString: model.setJsonString,
    onFieldsFromJson: (parsedFields) => {
      setFields(parsedFields);
      if (inputKindOf(parsedFields.input) === 'other') {
        setOtherInput(parsedFields.input);
      }
    },
    discardMessage:
      'This Thing Description has content the form cannot show (for example actions, events or properties without a value). Going back to the form discards the changes made in the JSON.',
  });

  useEffect(() => {
    const draft: ConnectionFormDraft = { inputMode, fields };
    model.restartFormState(draft as unknown as Record<string, any>);
  }, [model, inputMode, fields]);

  const update = (changes: Partial<ConnectionFormFields>) => setFields((previous) => ({ ...previous, ...changes }));
  const updateMqtt = (changes: Partial<ConnectionFormFields['mqtt']>) => setFields((previous) => ({ ...previous, mqtt: { ...previous.mqtt, ...changes } }));
  const updateKafka = (changes: Partial<ConnectionFormFields['kafka']>) => setFields((previous) => ({ ...previous, kafka: { ...previous.kafka, ...changes } }));
  const updateSetting = (index: number, changes: Partial<ConnectionSetting>) =>
    setFields((previous) => ({ ...previous, settings: replaceAt(previous.settings, index, { ...previous.settings[index], ...changes }) }));

  const selectInputKind = (kind: InputKind) => update({ input: kind === 'other' ? otherInput : kind });

  let step = 0;
  const nextStep = () => ++step;

  return (
    <div className={styles.page}>
      <ModeSwitch
        mode={inputMode}
        onChange={switchMode}
        formHint="Fill in the form, or switch to JSON to write the whole Thing Description."
        jsonHint="Write the whole Thing Description. Switching back to the form keeps it when the form can show it."
      />

      {inputMode === 'json' ? (
        <JsonEditor value={jsonString} onChange={model.setJsonString} issue={jsonIssue(jsonString)} />
      ) : (
        <FormLayout preview={<ConnectionPreview fields={fields} />}>
          <FormSection step={nextStep()} title="Input" description="Where Benthos reads the data from.">
            <div className={styles.inputCards} role="radiogroup" aria-label="Connection input">
              {INPUT_KINDS.map((option) => (
                <button
                  key={option.kind}
                  type="button"
                  role="radio"
                  aria-checked={inputKind === option.kind}
                  className={cx(styles.inputCard, inputKind === option.kind && styles.inputCardSelected)}
                  onClick={() => selectInputKind(option.kind)}
                >
                  <span className={styles.inputCardTitle}>{option.title}</span>
                  <span className={styles.inputCardDescription}>{option.description}</span>
                </button>
              ))}
            </div>
            {inputKind === 'other' && (
              <Field
                noMargin
                label="Benthos input"
                required
                description={
                  <>
                    Name of the input type, as in its Benthos configuration.{' '}
                    <TextLink href={BENTHOS_INPUTS_DOCS} external inline>
                      See the available inputs
                    </TextLink>
                  </>
                }
              >
                <Input
                  value={otherInput}
                  placeholder="e.g. amqp_0_9, nats, http_server"
                  onChange={(e) => {
                    setOtherInput(e.currentTarget.value);
                    update({ input: e.currentTarget.value.trim() });
                  }}
                />
              </Field>
            )}
          </FormSection>

          <FormSection step={nextStep()} title="General" description="How the connection Thing is identified.">
            <Field noMargin label="Identifier" required description="Unique name of the connection, part of its Thing id.">
              <Input
                value={fields.identifier}
                prefix={`${CONNECTION_ID_PREFIX}${fields.input || '<input>'}:`}
                placeholder="plant-sensors"
                onChange={(e) => update({ identifier: e.currentTarget.value })}
              />
            </Field>
            <Field noMargin label="Title" description="Human-readable name. The identifier is used when left empty.">
              <Input value={fields.title} placeholder="Plant sensors" onChange={(e) => update({ title: e.currentTarget.value })} />
            </Field>
          </FormSection>

          {inputKind === 'mqtt' && (
            <FormSection step={nextStep()} title="Source" description="MQTT brokers to connect to and topics to subscribe to.">
              <Field noMargin label="Broker URLs" required>
                <div className={styles.rows}>
                  {fields.mqtt.urls.map((url, index) => (
                    <div key={index} className={styles.row}>
                      <div className={styles.protocol}>
                        <Combobox
                          options={MQTT_PROTOCOLS.map((protocol) => ({ label: protocol, value: protocol }))}
                          value={url.protocol}
                          onChange={(option) => updateMqtt({ urls: replaceAt(fields.mqtt.urls, index, { ...url, protocol: option.value }) })}
                        />
                      </div>
                      <Input
                        className={styles.rowInput}
                        value={url.host}
                        prefix="://"
                        placeholder="broker.example.com:1883"
                        onChange={(e) => updateMqtt({ urls: replaceAt(fields.mqtt.urls, index, { ...url, host: e.currentTarget.value }) })}
                      />
                      <RemoveButton label="URL" disabled={fields.mqtt.urls.length === 1} onClick={() => updateMqtt({ urls: removeAt(fields.mqtt.urls, index) })} />
                    </div>
                  ))}
                  <AddButton label="Add URL" onClick={() => updateMqtt({ urls: [...fields.mqtt.urls, newMqttUrl()] })} />
                </div>
              </Field>
              <TopicsField
                topics={fields.mqtt.topics}
                placeholder="plant/+/temperature"
                description="Topic filters: + matches one level, # every level below."
                isValid={(topic) => MQTT_TOPIC_PATTERN.test(topic.trim())}
                onChange={(topics) => updateMqtt({ topics })}
              />
              <AuthField auth={fields.auth} onChange={(auth) => update({ auth })} />
            </FormSection>
          )}

          {inputKind === 'kafka' && (
            <FormSection step={nextStep()} title="Source" description="Kafka brokers to connect to, topics to consume and the consumer group.">
              <Field noMargin label="Broker addresses" required>
                <div className={styles.rows}>
                  {fields.kafka.addresses.map((address, index) => (
                    <div key={index} className={styles.row}>
                      <Input
                        className={styles.rowInput}
                        value={address.host}
                        placeholder="kafka.example.com"
                        onChange={(e) => updateKafka({ addresses: replaceAt(fields.kafka.addresses, index, { ...address, host: e.currentTarget.value }) })}
                      />
                      <Input
                        className={styles.port}
                        value={address.port}
                        prefix=":"
                        inputMode="numeric"
                        placeholder="9092"
                        onChange={(e) => updateKafka({ addresses: replaceAt(fields.kafka.addresses, index, { ...address, port: e.currentTarget.value }) })}
                      />
                      <RemoveButton
                        label="address"
                        disabled={fields.kafka.addresses.length === 1}
                        onClick={() => updateKafka({ addresses: removeAt(fields.kafka.addresses, index) })}
                      />
                    </div>
                  ))}
                  <AddButton label="Add address" onClick={() => updateKafka({ addresses: [...fields.kafka.addresses, newKafkaAddress()] })} />
                </div>
              </Field>
              <TopicsField topics={fields.kafka.topics} placeholder="opentwins.events" onChange={(topics) => updateKafka({ topics })} />
              <Field noMargin label="Consumer group" required>
                <Input
                  value={fields.kafka.consumerGroup}
                  placeholder="opentwins-connections"
                  onChange={(e) => updateKafka({ consumerGroup: e.currentTarget.value })}
                />
              </Field>
              <AuthField auth={fields.auth} onChange={(auth) => update({ auth })} />
            </FormSection>
          )}

          <FormSection
            step={nextStep()}
            title={inputKind === 'other' ? 'Settings' : 'Advanced settings'}
            description={
              inputKind === 'other'
                ? 'The configuration of the Benthos input: each setting becomes a key of it, credentials included if it needs them.'
                : 'Optional. Extra keys for the Benthos input configuration, e.g. checkpoint_limit.'
            }
          >
            {fields.settings.length === 0 && (
              <div className={styles.emptyState}>
                {inputKind === 'other' ? 'No settings yet. Add the keys the input needs.' : 'No extra settings.'}
              </div>
            )}
            {fields.settings.map((setting, index) => (
              <div key={index} className={styles.row}>
                <Input
                  className={styles.settingKey}
                  value={setting.key}
                  placeholder="Key"
                  onChange={(e) => updateSetting(index, { key: e.currentTarget.value })}
                />
                <div className={styles.settingType}>
                  <Combobox
                    options={SETTING_TYPE_OPTIONS}
                    value={setting.type}
                    onChange={(option: ComboboxOption<SettingType>) =>
                      updateSetting(index, { type: option.value, value: option.value === 'boolean' ? 'true' : setting.value })
                    }
                  />
                </div>
                {setting.type === 'boolean' ? (
                  <div className={styles.rowInput}>
                    <RadioButtonGroup
                      options={[{ label: 'true', value: 'true' }, { label: 'false', value: 'false' }]}
                      value={setting.value}
                      onChange={(value) => updateSetting(index, { value })}
                    />
                  </div>
                ) : (
                  <Input
                    className={styles.rowInput}
                    value={setting.value}
                    placeholder={SETTING_PLACEHOLDERS[setting.type]}
                    onChange={(e) => updateSetting(index, { value: e.currentTarget.value })}
                  />
                )}
                <RemoveButton label="setting" onClick={() => update({ settings: removeAt(fields.settings, index) })} />
              </div>
            ))}
            <AddButton label="Add setting" onClick={() => update({ settings: [...fields.settings, newSetting()] })} />
          </FormSection>

          {error && <Alert severity="error" title="The connection was not created">{error}</Alert>}
        </FormLayout>
      )}

      {inputMode === 'json' && error && <Alert severity="error" title="The connection was not created">{error}</Alert>}

      {discardModal}
    </div>
  );
};

/**
 * Credentials of the brokers. Benthos takes them once per input, for all its URLs (the orchestrator
 * turns them into user/password for MQTT and SASL for Kafka) and keeps them in a Kubernetes Secret.
 */
const AuthField = ({ auth, onChange }: { auth: ConnectionFormFields['auth']; onChange: (auth: ConnectionFormFields['auth']) => void }) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getConnectionFormStyles) };
  return (
    <Field noMargin label="Authentication" description="Username and password shared by all the brokers above. They are stored as a Kubernetes Secret.">
      <div className={styles.auth}>
        <Switch value={auth.enabled} onChange={(e) => onChange({ ...auth, enabled: e.currentTarget.checked })} />
        {auth.enabled && (
          <div className={styles.row}>
            <Input className={styles.rowInput} value={auth.username} placeholder="Username" onChange={(e) => onChange({ ...auth, username: e.currentTarget.value })} />
            <Input
              className={styles.rowInput}
              type="password"
              value={auth.password}
              placeholder="Password"
              onChange={(e) => onChange({ ...auth, password: e.currentTarget.value })}
            />
          </div>
        )}
      </div>
    </Field>
  );
};

/** Topic list with one input per topic. */
const TopicsField = ({ topics, placeholder, description, isValid, onChange }: {
  topics: string[];
  placeholder: string;
  description?: string;
  isValid?: (topic: string) => boolean;
  onChange: (topics: string[]) => void;
}) => {
  const styles = useStyles2(getFormLayoutStyles);
  return (
    <Field noMargin label="Topics" required description={description}>
      <div className={styles.rows}>
        {topics.map((topic, index) => (
          <div key={index} className={styles.row}>
            <Input
              className={styles.rowInput}
              value={topic}
              placeholder={placeholder}
              invalid={Boolean(topic) && isValid !== undefined && !isValid(topic)}
              onChange={(e) => onChange(replaceAt(topics, index, e.currentTarget.value))}
            />
            <RemoveButton label="topic" disabled={topics.length === 1} onClick={() => onChange(removeAt(topics, index))} />
          </div>
        ))}
        <AddButton label="Add topic" onClick={() => onChange([...topics, ''])} />
      </div>
    </Field>
  );
};

const getConnectionFormStyles = (theme: GrafanaTheme2) => ({
  page: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
  `,
  inputCards: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: ${theme.spacing(1.5)};
    ${theme.breakpoints.down('md')} {
      grid-template-columns: minmax(0, 1fr);
    }
  `,
  inputCard: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(0.5)};
    text-align: left;
    padding: ${theme.spacing(1.5, 2)};
    border: 1px solid ${theme.colors.border.medium};
    border-radius: ${theme.shape.radius.default};
    background: ${theme.colors.background.secondary};
    color: ${theme.colors.text.primary};
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;
    &:hover {
      border-color: ${theme.colors.border.strong};
    }
    &:focus-visible {
      outline: 2px solid ${theme.colors.primary.main};
      outline-offset: 2px;
    }
  `,
  inputCardSelected: css`
    border-color: ${theme.colors.primary.border};
    background: ${theme.colors.primary.transparent};
    &:hover {
      border-color: ${theme.colors.primary.border};
    }
  `,
  inputCardTitle: css`
    font-weight: ${theme.typography.fontWeightMedium};
  `,
  inputCardDescription: css`
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.secondary};
  `,
  auth: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(1)};
  `,
  protocol: css`
    flex: none;
    width: 110px;
  `,
  port: css`
    flex: none;
    width: 120px;
  `,
  settingKey: css`
    flex: 1 1 0;
    min-width: 0;
  `,
  settingType: css`
    flex: none;
    width: 120px;
  `,
});
