import React, { useState } from 'react';
import { Alert, Button, Field, Input, Modal, MultiCombobox, Switch } from '@grafana/ui';
import { SubscribedEvent } from 'types/wot.types';
import { searchThingOptions } from './thingSearch';

/** Subscription without surrounding spaces and without empty optional fields. */
export const normalizeSubscription = (subscription: SubscribedEvent): SubscribedEvent => ({
  'otv2:event': subscription['otv2:event'].trim(),
  ...(subscription['otv2:type']?.trim() ? { 'otv2:type': subscription['otv2:type'].trim() } : {}),
  ...(subscription['otv2:source']?.length ? { 'otv2:source': subscription['otv2:source'] } : {}),
  'otv2:autoEmitState': Boolean(subscription['otv2:autoEmitState']),
});

/** Fields of a subscription, shared by the subscription modal and the Thing form. */
export const SubscriptionFields = ({ value, onChange, eventLocked = false, eventError, autoFocus = false }: {
  value: SubscribedEvent;
  onChange: (subscription: SubscribedEvent) => void;
  /** The service identifies a saved subscription by its event, so it cannot be renamed. */
  eventLocked?: boolean;
  eventError?: string;
  autoFocus?: boolean;
}) => (
  <>
    <Field
      noMargin
      label="Event"
      description={eventLocked ? 'The event identifies the subscription and cannot be changed.' : 'Name of the event, as declared by the Thing that emits it.'}
      required
      invalid={!!eventError}
      error={eventError}
    >
      <Input
        autoFocus={autoFocus}
        disabled={eventLocked}
        value={value['otv2:event']}
        onChange={(e) => onChange({ ...value, 'otv2:event': e.currentTarget.value })}
        placeholder="e.g. power01.changed"
      />
    </Field>
    <Field noMargin label="Sources" description="Things whose event is listened to. Leave it empty to listen to any Thing that emits it.">
      <MultiCombobox<string>
        options={searchThingOptions}
        // Sources may be Things that are not registered yet
        createCustomValue
        value={value['otv2:source'] ?? []}
        onChange={(selected) => onChange({ ...value, 'otv2:source': selected.map((option) => option.value) })}
        placeholder="Any Thing"
      />
    </Field>
    <Field noMargin label="Payload type" description="Optional. Media type of the event payload.">
      <Input value={value['otv2:type'] ?? ''} onChange={(e) => onChange({ ...value, 'otv2:type': e.currentTarget.value })} placeholder="application/json" />
    </Field>
    <Field noMargin label="Auto-emit state" description="Fast path: the Thing emits its state with every event it receives, and its rules do not run for it.">
      <Switch value={!!value['otv2:autoEmitState']} onChange={(e) => onChange({ ...value, 'otv2:autoEmitState': e.currentTarget.checked })} />
    </Field>
  </>
);

/** Form to create or edit a subscription, used by the Subscribed events tab and the Overview graph. */
export const SubscriptionFormModal = ({ initial, subscribedEvents, isSaving = false, error, onSave, onDismiss }: {
  /** Subscription being edited; a new one is created when it is absent. */
  initial?: SubscribedEvent;
  /** Events the Thing already listens to: saving a new subscription to one of them would replace it. */
  subscribedEvents: string[];
  isSaving?: boolean;
  error?: string;
  onSave: (subscription: SubscribedEvent) => void;
  onDismiss: () => void;
}) => {
  const [subscription, setSubscription] = useState<SubscribedEvent>(initial ?? { 'otv2:event': '' });
  const eventName = subscription['otv2:event'].trim();
  const isAlreadySubscribed = !initial && subscribedEvents.includes(eventName);
  const isValid = eventName !== '' && !isAlreadySubscribed;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isValid) {
      onSave(normalizeSubscription(subscription));
    }
  };

  return (
    <Modal title={initial ? 'Edit subscription' : 'Subscribe to an event'} isOpen onDismiss={onDismiss}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && <Alert severity="error" title="The subscription could not be saved">{error}</Alert>}
        <SubscriptionFields
          value={subscription}
          onChange={setSubscription}
          eventLocked={!!initial}
          eventError={isAlreadySubscribed ? 'This Thing is already subscribed to this event. Edit that subscription instead.' : undefined}
          autoFocus={!initial}
        />
        <Modal.ButtonRow>
          <Button variant="secondary" fill="outline" onClick={onDismiss}>Cancel</Button>
          <Button type="submit" disabled={!isValid || isSaving} icon={isSaving ? 'spinner' : undefined}>Save</Button>
        </Modal.ButtonRow>
      </form>
    </Modal>
  );
};
