import React, { useState } from 'react';
import { Alert, Button, Field, Input, Modal, MultiCombobox, Switch } from '@grafana/ui';
import { SubscribedEvent } from 'types/wot.types';
import { searchThingOptions } from './thingSearch';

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
  const [eventName, setEventName] = useState(initial?.['otv2:event'] ?? '');
  const [sources, setSources] = useState<string[]>(initial?.['otv2:source'] ?? []);
  const [payloadType, setPayloadType] = useState(initial?.['otv2:type'] ?? '');
  const [autoEmitState, setAutoEmitState] = useState(!!initial?.['otv2:autoEmitState']);
  const isAlreadySubscribed = !initial && subscribedEvents.includes(eventName.trim());
  const isValid = eventName.trim() !== '' && !isAlreadySubscribed;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isValid) {
      onSave({
        'otv2:event': eventName.trim(),
        ...(payloadType.trim() ? { 'otv2:type': payloadType.trim() } : {}),
        ...(sources.length > 0 ? { 'otv2:source': sources } : {}),
        'otv2:autoEmitState': autoEmitState,
      });
    }
  };

  return (
    <Modal title={initial ? 'Edit subscription' : 'Subscribe to an event'} isOpen onDismiss={onDismiss}>
      <form onSubmit={submit}>
        {error && <Alert severity="error" title="The subscription could not be saved">{error}</Alert>}
        <Field
          label="Event"
          // The service identifies subscriptions by their event, so renaming would create another one
          description={initial ? 'The event identifies the subscription and cannot be changed.' : 'Name of the event, as declared by the Thing that emits it.'}
          required
          invalid={isAlreadySubscribed}
          error={isAlreadySubscribed ? 'This Thing is already subscribed to this event. Edit that subscription instead.' : undefined}
        >
          <Input autoFocus={!initial} disabled={!!initial} value={eventName} onChange={(e) => setEventName(e.currentTarget.value)} placeholder="e.g. power01.changed" />
        </Field>
        <Field label="Sources" description="Things whose event is listened to. Leave it empty to listen to any Thing that emits it.">
          <MultiCombobox<string>
            options={searchThingOptions}
            // Sources may be Things that are not registered yet
            createCustomValue
            value={sources}
            onChange={(selected) => setSources(selected.map((option) => option.value))}
            placeholder="Any Thing"
          />
        </Field>
        <Field label="Payload type" description="Optional. Media type of the event payload.">
          <Input value={payloadType} onChange={(e) => setPayloadType(e.currentTarget.value)} placeholder="application/json" />
        </Field>
        <Field label="Auto-emit state" description="Fast path: this Thing emits its state with every event it receives.">
          <Switch value={autoEmitState} onChange={(e) => setAutoEmitState(e.currentTarget.checked)} />
        </Field>
        <Modal.ButtonRow>
          <Button variant="secondary" fill="outline" onClick={onDismiss}>Cancel</Button>
          <Button type="submit" disabled={!isValid || isSaving} icon={isSaving ? 'spinner' : undefined}>Save</Button>
        </Modal.ButtonRow>
      </form>
    </Modal>
  );
};
