import React from 'react';
import { Icon, useStyles2 } from '@grafana/ui';
import { Flow, FlowArrow, FlowNode, getFormLayoutStyles, PreviewPanel } from 'components/forms';
import { buildPipelinePayload, describeCron, PipelineFormFields } from './pipelinePayload';

/**
 * Live summary of the pipeline being created, drawn as the flow the worker runs on every schedule:
 * Thing properties → model inputs → model → Kafka events.
 */
export const PipelinePreview = ({ fields }: { fields: PipelineFormFields }) => {
  const styles = useStyles2(getFormLayoutStyles);
  const sourceThings = fields.sourceThings.filter((source) => source.thingId);
  const targetEvents = fields.targetEvents.filter((event) => event.topic || event.event_type);

  return (
    <PreviewPanel
      eyebrow="Pipeline preview"
      name={fields.name}
      emptyName="unnamed pipeline"
      chip={{ icon: 'clock-nine', text: describeCron(fields.cron) }}
      issue={getValidationMessage(fields)}
    >
      <Flow>
        {sourceThings.length === 0 ? (
          <FlowNode icon="database" title="Empty input" muted>
            The model runs without Thing data.
          </FlowNode>
        ) : (
          sourceThings.map((source) => (
            <FlowNode key={source.thingId} icon="cube" title={source.thingLabel || source.thingId}>
              {source.mappings.map((mapping, index) => (
                <div key={index} className={styles.nodeLine}>
                  <span className={styles.mono}>{mapping.property || '…'}</span>
                  <Icon name="arrow-right" size="xs" />
                  <span className={styles.mono}>{mapping.mapping_key || '…'}</span>
                </div>
              ))}
            </FlowNode>
          ))
        )}
        <FlowArrow />
        <FlowNode icon="brain" title={fields.model || 'No model selected'} muted={!fields.model} highlighted={Boolean(fields.model)} />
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
      </Flow>
    </PreviewPanel>
  );
};

/** The same validation that runs on submit, so the preview never disagrees with it. */
function getValidationMessage(fields: PipelineFormFields): string | null {
  try {
    buildPipelinePayload(fields);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}
