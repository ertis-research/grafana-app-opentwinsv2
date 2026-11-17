import React from 'react';
import { useStyles2 } from '@grafana/ui';
import { Flow, FlowArrow, FlowNode, getFormLayoutStyles, PreviewDocument, PreviewPanel } from 'components/forms';
import { buildConnectionThing, connectionFormIssue, ConnectionFormFields, connectionThingId } from './connectionPayload';

/**
 * Live summary of the connection being created: where Benthos reads the data from, what it reads, and
 * the Thing Description that will be sent (only once the form is complete, since it cannot be built before).
 */
export const ConnectionPreview = ({ fields }: { fields: ConnectionFormFields }) => {
  const styles = useStyles2(getFormLayoutStyles);
  const issue = connectionFormIssue(fields);
  const input = fields.input.trim();
  const settingKeys = fields.settings.map((setting) => setting.key.trim()).filter(Boolean);

  return (
    <PreviewPanel
      eyebrow="Connection preview"
      name={input && fields.identifier.trim() ? connectionThingId(fields) : ''}
      emptyName="urn:connections:…"
      chip={input ? { icon: 'plug', text: `Benthos input: ${input}` } : undefined}
      issue={issue}
    >
      <Flow>
        {input === 'mqtt' && (
          <>
            <FlowNode icon="database" title="MQTT brokers">
              {fields.mqtt.urls.map((url, index) => (
                <span key={index} className={styles.mono}>{url.host.trim() ? `${url.protocol}://${url.host.trim()}` : '…'}</span>
              ))}
            </FlowNode>
            <FlowArrow />
            <FlowNode icon="rss" title="Topics">
              {fields.mqtt.topics.map((topic, index) => <span key={index} className={styles.mono}>{topic || '…'}</span>)}
            </FlowNode>
          </>
        )}
        {input === 'kafka' && (
          <>
            <FlowNode icon="database" title="Kafka brokers">
              {fields.kafka.addresses.map((address, index) => (
                <span key={index} className={styles.mono}>{address.host.trim() ? `${address.host.trim()}:${address.port}` : '…'}</span>
              ))}
            </FlowNode>
            <FlowArrow />
            <FlowNode icon="rss" title={`Topics · group ${fields.kafka.consumerGroup || '…'}`}>
              {fields.kafka.topics.map((topic, index) => <span key={index} className={styles.mono}>{topic || '…'}</span>)}
            </FlowNode>
          </>
        )}
        {input !== 'mqtt' && input !== 'kafka' && (
          <FlowNode icon="plug" title={input ? `Benthos input ${input}` : 'Benthos input not chosen'} muted={!input}>
            {settingKeys.length === 0
              ? 'No settings yet.'
              : settingKeys.map((key) => <span key={key} className={styles.mono}>{key}</span>)}
          </FlowNode>
        )}
        <FlowArrow />
        <FlowNode icon="cube" title={fields.title.trim() || fields.identifier.trim() || 'Connection Thing'} highlighted={!issue}>
          Publishes the data as CloudEvents to Kafka.
        </FlowNode>
      </Flow>

      {!issue && <PreviewDocument title="Thing Description" document={buildConnectionThing(fields)} />}
    </PreviewPanel>
  );
};
