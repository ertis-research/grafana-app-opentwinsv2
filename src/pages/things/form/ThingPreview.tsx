import React from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Icon, useStyles2 } from '@grafana/ui';
import { Flow, FlowArrow, FlowNode, getFormLayoutStyles, PreviewDocument, PreviewPanel } from 'components/forms';
import { buildThingDescription, thingFormIssue, ThingFormFields } from './thingPayload';

/**
 * Live summary of the Thing being created, drawn as its behaviour in OpenTwins: the events it listens
 * to run its rules, which update its state and emit its events. Below, the Thing Description that will
 * be sent (only once the form is complete, since it cannot be built before).
 */
export const ThingPreview = ({ fields }: { fields: ThingFormFields }) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getPreviewStyles) };
  const issue = thingFormIssue(fields);
  const rules = fields.rules.filter((rule) => rule.name.trim() && rule.rule);
  const properties = fields.properties.filter((property) => property.name.trim());
  const events = fields.events.filter((event) => event.name.trim());
  const hasBehaviour = fields.subscribedEvents.length > 0 || rules.length > 0;

  return (
    <PreviewPanel
      eyebrow="Thing preview"
      name={fields.id.trim()}
      emptyName="urn:…"
      chip={fields.semanticTypes.length > 0 ? { icon: 'tag-alt', text: fields.semanticTypes.join(', ') } : undefined}
      issue={issue}
    >
      <Flow>
        {hasBehaviour && (
          <>
            <FlowNode icon="rss" title="Listens to" muted={fields.subscribedEvents.length === 0}>
              {fields.subscribedEvents.length === 0
                ? 'No subscribed events: the rules never run.'
                : fields.subscribedEvents.map((subscription) => (
                    <span key={subscription['otv2:event']} className={styles.mono}>
                      {subscription['otv2:event']}
                      {subscription['otv2:autoEmitState'] ? ' · state only' : ''}
                    </span>
                  ))}
            </FlowNode>
            <FlowArrow />
            <FlowNode icon="code-branch" title="Rules" muted={rules.length === 0}>
              {rules.length === 0
                ? 'No rules: the events do not change the state.'
                : rules.map(({ key, name, rule }) => {
                    const updates = Object.keys(rule?.['otv2:then']?.['otv2:updateState'] ?? {});
                    const emits = (rule?.['otv2:then']?.['otv2:emitEvent'] ?? []).map((emission) => emission.event);
                    return (
                      <span key={key} className={styles.nodeLine}>
                        <span className={styles.mono}>{name}</span>
                        {(updates.length > 0 || emits.length > 0) && <Icon name="arrow-right" size="xs" />}
                        <span className={styles.mono}>{[...updates, ...emits.map((event) => `⚡${event}`)].join(', ')}</span>
                      </span>
                    );
                  })}
            </FlowNode>
            <FlowArrow />
          </>
        )}
        <FlowNode icon="database" title={`State · ${properties.length} ${properties.length === 1 ? 'property' : 'properties'}`} muted={properties.length === 0}>
          {properties.map((property) => (
            <span key={property.name} className={styles.nodeLine}>
              <span className={styles.mono}>{property.name}</span>
              <span className={styles.type}>
                {property.type}
                {property.unit.trim() ? ` · ${property.unit.trim()}` : ''}
                {property.isDerived ? ' · derived' : ''}
              </span>
            </span>
          ))}
        </FlowNode>
        {events.length > 0 && (
          <>
            <FlowArrow />
            <FlowNode icon="bolt" title="Emits">
              {events.map((event) => (
                <span key={event.name} className={styles.mono}>{event.name}</span>
              ))}
            </FlowNode>
          </>
        )}
      </Flow>

      {(fields.links.length > 0 || fields.actions.length > 0) && (
        <div className={styles.facts}>
          {fields.links.length > 0 && <span>{fields.links.length} {fields.links.length === 1 ? 'relation' : 'relations'}</span>}
          {fields.actions.length > 0 && <span>{fields.actions.length} {fields.actions.length === 1 ? 'action' : 'actions'}</span>}
        </div>
      )}

      {!issue && <PreviewDocument title="Thing Description" document={buildThingDescription(fields)} />}
    </PreviewPanel>
  );
};

const getPreviewStyles = (theme: GrafanaTheme2) => ({
  type: css`
    flex: none;
    font-size: ${theme.typography.bodySmall.fontSize};
    color: ${theme.colors.text.disabled};
  `,
  facts: css`
    display: flex;
    gap: ${theme.spacing(2)};
    color: ${theme.colors.text.secondary};
    font-size: ${theme.typography.bodySmall.fontSize};
  `,
});
