import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Alert, Combobox, ComboboxOption, Field, Input, TagsInput, TextArea, useStyles2 } from '@grafana/ui';
import {
  AddButton,
  FormLayout,
  FormSection,
  getFormLayoutStyles,
  JsonEditor,
  ModeSwitch,
  removeAt,
  replaceAt,
  useFormJsonSync,
} from 'components/forms';
import { LinkFields } from 'pages/things/details/tabs/LinkFormModal';
import { SubscriptionFields } from 'pages/things/details/tabs/SubscriptionFormModal';
import { RuleEditor, RuleEditorState } from 'pages/things/details/tabs/rules/RuleEditorModal';
import type { SubscribedEvent, WoTLink, WoTThing } from 'types/wot.types';
import type { ThingFormDraft, ThingFormScene } from './ThingFormScene';
import { AffordanceCard, FieldGrid } from './AffordanceCard';
import { DATA_TYPE_OPTIONS, PropertyCard } from './PropertyCard';
import { ThingPreview } from './ThingPreview';
import {
  ActionFields,
  buildThingDescription,
  DataType,
  emptyThingFields,
  EventFields,
  newAction,
  newEvent,
  newProperty,
  newRuleKey,
  parseThingDescription,
  parseTypedValue,
  PropertyFields,
  ThingFormFields,
  thingJsonIssue,
  URN_PREFIX,
} from './thingPayload';

const NO_DATA = 'none';
const OPTIONAL_TYPE_OPTIONS: Array<ComboboxOption<string>> = [{ label: 'no data', value: NO_DATA }, ...DATA_TYPE_OPTIONS];

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** Property values that cannot be converted yet are left out, so switching to JSON never fails. */
function withConvertibleValues(property: PropertyFields): PropertyFields {
  let { defaultValue, derivedLogic } = property;
  try {
    parseTypedValue(property.type, defaultValue, property.name);
  } catch {
    defaultValue = '';
  }
  let isDerived = property.isDerived;
  if (parseJson(derivedLogic) === undefined) {
    derivedLogic = '';
    isDerived = false;
  }
  return { ...property, defaultValue, isDerived, derivedLogic };
}

/**
 * Id typed after the fixed "urn:" prefix: spaces are dropped as they are typed, and a pasted id that
 * already starts with "urn:" is not prefixed twice.
 */
function thingIdFromInput(typed: string): string {
  const name = typed.replace(/\s/g, '');
  if (!name) {
    return '';
  }
  return name.startsWith(URN_PREFIX) ? name : `${URN_PREFIX}${name}`;
}

/** Thing Description of the form values to start the JSON editor with. */
const draftThingDescription = (fields: ThingFormFields) =>
  JSON.stringify(buildThingDescription({ ...fields, properties: fields.properties.map(withConvertibleValues) }), null, 2);

/**
 * Thing a rule editor reads: the properties and subscribed events being written, and the names of the
 * other rules (so it can tell when a name is taken).
 */
const ruleEditorThing = (fields: ThingFormFields, ruleKey: string): WoTThing => ({
  id: fields.id,
  title: fields.title,
  properties: Object.fromEntries(fields.properties.filter((property) => property.name.trim()).map((property) => [property.name.trim(), { type: property.type }])),
  'otv2:subscribedEvents': fields.subscribedEvents,
  'otv2:rules': Object.fromEntries(fields.rules.filter((rule) => rule.key !== ruleKey && rule.name.trim()).map((rule) => [rule.name.trim(), rule.rule ?? {}])),
});

/** Header summary of a subscription: where the event comes from and whether rules run for it. */
const subscriptionSummary = (subscription: SubscribedEvent) => {
  const sources = subscription['otv2:source']?.length ?? 0;
  return [sources > 0 ? `from ${sources} ${sources === 1 ? 'Thing' : 'Things'}` : 'from any Thing', subscription['otv2:autoEmitState'] ? 'state only' : '']
    .filter(Boolean)
    .join(' · ');
};

/**
 * Thing form: a guided form for the W3C WoT Thing Description and the OpenTwins extensions (otv2),
 * or the whole TD as JSON. Switching to JSON starts from what the form describes; switching back keeps
 * the JSON, including what the form does not edit.
 */
export const ThingFormTab = ({ model }: { model: ThingFormScene }) => {
  const styles = { ...useStyles2(getFormLayoutStyles), ...useStyles2(getThingFormStyles) };
  const { error, jsonString } = model.useState();
  const [fields, setFields] = useState<ThingFormFields>(emptyThingFields);

  const { inputMode, switchMode, discardModal } = useFormJsonSync({
    fields,
    toJson: draftThingDescription,
    fromJson: (json) => parseThingDescription(parseJson(json)),
    jsonString,
    setJsonString: model.setJsonString,
    onFieldsFromJson: setFields,
    discardMessage:
      'This Thing Description has content the form cannot show (for example a property with an unknown type, or invalid JSON). Going back to the form discards the changes made in the JSON.',
  });

  useEffect(() => {
    const draft: ThingFormDraft = { inputMode, fields };
    model.restartFormState(draft as unknown as Record<string, any>);
  }, [model, inputMode, fields]);

  const update = (changes: Partial<ThingFormFields>) => setFields((previous) => ({ ...previous, ...changes }));
  const updateProperty = (index: number, changes: Partial<PropertyFields>) =>
    setFields((previous) => ({ ...previous, properties: replaceAt(previous.properties, index, { ...previous.properties[index], ...changes }) }));
  const updateEvent = (index: number, changes: Partial<EventFields>) =>
    setFields((previous) => ({ ...previous, events: replaceAt(previous.events, index, { ...previous.events[index], ...changes }) }));
  const updateAction = (index: number, changes: Partial<ActionFields>) =>
    setFields((previous) => ({ ...previous, actions: replaceAt(previous.actions, index, { ...previous.actions[index], ...changes }) }));
  const updateLink = (index: number, link: WoTLink) => setFields((previous) => ({ ...previous, links: replaceAt(previous.links, index, link) }));
  const updateSubscription = (index: number, subscription: SubscribedEvent) =>
    setFields((previous) => ({ ...previous, subscribedEvents: replaceAt(previous.subscribedEvents, index, subscription) }));
  // Rules are matched by key: their name may be empty or repeated while it is being written
  const updateRule = (key: string, { name, rule, problems }: RuleEditorState) =>
    setFields((previous) => ({ ...previous, rules: previous.rules.map((item) => (item.key === key ? { ...item, name, rule, problems } : item)) }));


  return (
    <div className={styles.page}>
      <ModeSwitch
        mode={inputMode}
        onChange={switchMode}
        formHint="Fill in the form, or switch to JSON to write the whole Thing Description."
        jsonHint="Write the whole Thing Description. Switching back to the form keeps everything, also what the form does not edit."
      />

      {inputMode === 'json' ? (
        <JsonEditor value={jsonString} onChange={model.setJsonString} issue={thingJsonIssue(jsonString)} />
      ) : (
        <FormLayout preview={<ThingPreview fields={fields} />}>
          <FormSection step={1} title="General" description="How the Thing is identified and what it is.">
            <Field noMargin label="Id" required description="Unique URN of the Thing: a namespace and a name, e.g. urn:dev:plant:pump-1.">
              <Input
                prefix={URN_PREFIX}
                value={fields.id.startsWith(URN_PREFIX) ? fields.id.slice(URN_PREFIX.length) : fields.id}
                placeholder="dev:plant:pump-1"
                onChange={(e) => update({ id: thingIdFromInput(e.currentTarget.value) })}
              />
            </Field>
            <Field noMargin label="Title">
              <Input value={fields.title} placeholder="Pump 1" onChange={(e) => update({ title: e.currentTarget.value })} />
            </Field>
            <Field noMargin label="Description">
              <TextArea rows={2} value={fields.description} onChange={(e) => update({ description: e.currentTarget.value })} />
            </Field>
            <Field noMargin label="Semantic types" description="Optional @type annotations, e.g. saref:Pump. Press Enter after each one.">
              <TagsInput tags={fields.semanticTypes} placeholder="Add a type" addOnBlur onChange={(semanticTypes) => update({ semanticTypes })} />
            </Field>
          </FormSection>

          <FormSection step={2} title="Properties" description="The state of the Thing. Rules update it from the events it listens to.">
            {fields.properties.length === 0 && <div className={styles.emptyState}>No properties yet.</div>}
            {fields.properties.map((property, index) => (
              <PropertyCard
                key={index}
                property={property}
                onChange={(changes) => updateProperty(index, changes)}
                onRemove={() => update({ properties: removeAt(fields.properties, index) })}
              />
            ))}
            <AddButton label="Add property" onClick={() => update({ properties: [...fields.properties, newProperty()] })} />
          </FormSection>

          <FormSection step={3} title="Events" description="Events the Thing emits. Its rules emit them.">
            {fields.events.length === 0 && <div className={styles.emptyState}>No events yet.</div>}
            {fields.events.map((event, index) => (
              <AffordanceCard key={index} kind="event" name={event.name} onRemove={() => update({ events: removeAt(fields.events, index) })}>
                <FieldGrid>
                  <Field noMargin label="Name" required>
                    <Input value={event.name} onChange={(e) => updateEvent(index, { name: e.currentTarget.value })} />
                  </Field>
                  <Field noMargin label="Data type" description="Type of the payload sent with the event.">
                    <TypeSelect value={event.dataType} onChange={(dataType) => updateEvent(index, { dataType })} />
                  </Field>
                </FieldGrid>
                <Field noMargin label="Description">
                  <Input value={event.description} onChange={(e) => updateEvent(index, { description: e.currentTarget.value })} />
                </Field>
              </AffordanceCard>
            ))}
            <AddButton label="Add event" onClick={() => update({ events: [...fields.events, newEvent()] })} />
          </FormSection>

          <FormSection
            step={4}
            title="Actions"
            description="Operations the Thing offers. They are declared in the Thing Description, but OpenTwins does not execute them yet."
          >
            {fields.actions.length === 0 && <div className={styles.emptyState}>No actions.</div>}
            {fields.actions.map((action, index) => (
              <AffordanceCard key={index} kind="action" name={action.name} onRemove={() => update({ actions: removeAt(fields.actions, index) })}>
                <FieldGrid columns={3}>
                  <Field noMargin label="Name" required>
                    <Input value={action.name} onChange={(e) => updateAction(index, { name: e.currentTarget.value })} />
                  </Field>
                  <Field noMargin label="Input type">
                    <TypeSelect value={action.inputType} onChange={(inputType) => updateAction(index, { inputType })} />
                  </Field>
                  <Field noMargin label="Output type">
                    <TypeSelect value={action.outputType} onChange={(outputType) => updateAction(index, { outputType })} />
                  </Field>
                </FieldGrid>
                <Field noMargin label="Description">
                  <Input value={action.description} onChange={(e) => updateAction(index, { description: e.currentTarget.value })} />
                </Field>
              </AffordanceCard>
            ))}
            <AddButton label="Add action" onClick={() => update({ actions: [...fields.actions, newAction()] })} />
          </FormSection>

          <FormSection step={5} title="Relations" description="Links to other Things. They become the relations of the twin graph.">
            {fields.links.length === 0 && <div className={styles.emptyState}>No relations.</div>}
            {fields.links.map((link, index) => (
              <AffordanceCard
                key={index}
                kind="relation"
                name={link.rel ?? ''}
                summary={link.href.trim() ? `→ ${link.href.trim()}` : undefined}
                onRemove={() => update({ links: removeAt(fields.links, index) })}
              >
                <LinkFields value={link} onChange={(next) => updateLink(index, next)} />
              </AffordanceCard>
            ))}
            <AddButton label="Add relation" onClick={() => update({ links: [...fields.links, { rel: '', href: '' }] })} />
          </FormSection>

          <FormSection
            step={6}
            title="Behaviour"
            description="The events the Thing listens to and the rules that react to them."
          >
            <h4 className={styles.subheading}>Subscribed events</h4>
            {fields.subscribedEvents.length === 0 && <div className={styles.emptyState}>The Thing does not listen to any event.</div>}
            {fields.subscribedEvents.map((subscription, index) => (
              <AffordanceCard
                key={index}
                kind="subscription"
                name={subscription['otv2:event']}
                summary={subscriptionSummary(subscription)}
                onRemove={() => update({ subscribedEvents: removeAt(fields.subscribedEvents, index) })}
              >
                <SubscriptionFields value={subscription} onChange={(next) => updateSubscription(index, next)} />
              </AffordanceCard>
            ))}
            <AddButton label="Subscribe to an event" onClick={() => update({ subscribedEvents: [...fields.subscribedEvents, { 'otv2:event': '' }] })} />

            <h4 className={styles.subheading}>Rules</h4>
            {fields.rules.length === 0 && <div className={styles.emptyState}>No rules: the events do not change the state.</div>}
            {fields.rules.map((rule) => (
              <AffordanceCard
                key={rule.key}
                kind="rule"
                name={rule.name}
                summary={rule.rule?.['otv2:description']}
                collapsible
                // New rules open to be written; the ones read from JSON start folded to keep the list short
                defaultOpen={rule.rule === null}
                onRemove={() => update({ rules: fields.rules.filter((item) => item.key !== rule.key) })}
              >
                <RuleEditor
                  thing={ruleEditorThing(fields, rule.key)}
                  ruleName={rule.name || undefined}
                  rule={rule.rule ?? undefined}
                  onChange={(state) => updateRule(rule.key, state)}
                />
              </AffordanceCard>
            ))}
            <AddButton
              label="Add rule"
              onClick={() => update({ rules: [...fields.rules, { key: newRuleKey(), name: '', rule: null, problems: [] }] })}
            />
          </FormSection>

          {error && <Alert severity="error" title="The Thing was not created">{error}</Alert>}
        </FormLayout>
      )}

      {inputMode === 'json' && error && <Alert severity="error" title="The Thing was not created">{error}</Alert>}
      {discardModal}

    </div>
  );
};

/** Data type of an event or action payload, which may have none. */
const TypeSelect = ({ value, onChange }: { value: DataType | ''; onChange: (type: DataType | '') => void }) => (
  <Combobox
    options={OPTIONAL_TYPE_OPTIONS}
    value={value || NO_DATA}
    onChange={(option) => onChange(option.value === NO_DATA ? '' : (option.value as DataType))}
  />
);

const getThingFormStyles = (theme: GrafanaTheme2) => ({
  page: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
  `,
  subheading: css`
    margin: ${theme.spacing(1, 0, 0)};
    font-size: ${theme.typography.body.fontSize};
    font-weight: ${theme.typography.fontWeightMedium};
  `,
});
