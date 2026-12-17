import React from 'react';
import { Icon, useStyles2 } from '@grafana/ui';
import { Flow, FlowArrow, FlowNode, getFormLayoutStyles, PreviewPanel } from 'components/forms';
import { describeCron, PipelineFormFields } from './pipelinePayload';

/**
 * Live summary of the pipeline being saved, drawn as the flow the worker runs on every schedule:
 * Thing properties and fixed values → model inputs → model → Kafka events. `issue` is what keeps it from
 * being submitted, if anything.
 */
export const PipelinePreview = ({ fields, issue }: { fields: PipelineFormFields; issue: string | null }) => {
  const styles = useStyles2(getFormLayoutStyles);
  const sourceThings = fields.sourceThings.filter((source) => source.thingId);
  const staticInputs = fields.staticInputs.filter((input) => input.name.trim());
  const targetEvents = fields.targetEvents.filter((event) => event.topic || event.event_type);
  // Links, rules and the like travel with the pipeline although the form cannot edit them
  const keptContent = Object.keys(fields.extraContent);

  return (
    <PreviewPanel
      eyebrow="Pipeline preview"
      name={fields.name}
      emptyName="unnamed pipeline"
      chip={{ icon: 'clock-nine', text: describeCron(fields.cron) }}
      issue={issue}
    >
      <Flow>
        {sourceThings.length === 0 && staticInputs.length === 0 ? (
          <FlowNode icon="database" title="Empty input" muted>
            The model runs without Thing data.
          </FlowNode>
        ) : (
          <>
            {sourceThings.map((source) => (
              <FlowNode key={source.thingId} icon="cube" title={source.thingLabel || source.thingId}>
                {source.mappings.map((mapping, index) => (
                  <div key={index} className={styles.nodeLine}>
                    <span className={styles.mono}>{mapping.property || '…'}</span>
                    <Icon name="arrow-right" size="xs" />
                    <span className={styles.mono}>{mapping.mapping_key || '…'}</span>
                  </div>
                ))}
              </FlowNode>
            ))}
            {staticInputs.length > 0 && (
              <FlowNode icon="sliders-v-alt" title="Fixed values">
                {staticInputs.map((input, index) => (
                  <div key={index} className={styles.nodeLine}>
                    <span className={styles.mono}>{input.name.trim()}</span>
                    <Icon name="arrow-right" size="xs" />
                    <span className={styles.mono}>{input.type === 'text' ? JSON.stringify(input.value) : input.value || '…'}</span>
                  </div>
                ))}
              </FlowNode>
            )}
          </>
        )}
        <FlowArrow />
        <FlowNode icon="layer-group" title={fields.model || 'No model selected'} muted={!fields.model} highlighted={Boolean(fields.model)} />
        <FlowArrow />
        {targetEvents.length === 0 ? (
          <FlowNode icon="rss" title="No output events" muted />
        ) : (
          targetEvents.map((event, index) => (
            <FlowNode key={index} icon="rss" title={event.topic || '…'}>
              <span className={styles.mono}>{event.event_type || '…'}</span>
            </FlowNode>
          ))
        )}
        {keptContent.length > 0 && (
          <FlowNode icon="link" title="Also kept as it is" muted>
            <span className={styles.mono}>{keptContent.join(', ')}</span>
          </FlowNode>
        )}
      </Flow>
    </PreviewPanel>
  );
};
