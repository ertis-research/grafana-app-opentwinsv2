import React, { useState } from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { Alert, Button, ConfirmModal, Field, IconButton, Input, Modal, MultiCombobox, Switch, useStyles2 } from '@grafana/ui';
import { SubscribedEvent, WoTThing } from 'types/wot.types';
import { thingService } from 'services/thingService';
import type { ThingDetailsScene } from '../ThingDetailsScene';
import { useThingEdit } from './useThingEdit';
import { TabEmptyState, TabHeader } from './TabLayout';
import { searchThingOptions } from './thingSearch';

const SubscriptionFormModal = ({ initial, subscribedEvents, isSaving, error, onSave, onDismiss }: {
  /** Subscription being edited; a new one is created when it is absent. */
  initial?: SubscribedEvent;
  /** Events the Thing already listens to: saving a new subscription to one of them would replace it. */
  subscribedEvents: string[];
  isSaving: boolean;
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

export const SubscribedEventsTab: React.FC<{ thing: WoTThing; scene?: ThingDetailsScene }> = ({ thing, scene }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const { runEdit, isSaving, error, clearError, canEdit } = useThingEdit(scene);
  // `null` opens the form for a new subscription
  const [editedSubscription, setEditedSubscription] = useState<SubscribedEvent | null>();
  const [eventToUnsubscribe, setEventToUnsubscribe] = useState<string>();
  const subscriptions = thing['otv2:subscribedEvents'] ?? [];

  const closeForm = () => {
    setEditedSubscription(undefined);
    clearError();
  };

  const saveSubscription = async (subscription: SubscribedEvent) => {
    // The service replaces the subscription to the same event, so creating and editing are the same call
    if (await runEdit(() => thingService.saveThingSubscription(thing.id, subscription), 'Could not save the subscription.')) {
      setEditedSubscription(undefined);
    }
  };

  const unsubscribe = async () => {
    const eventName = eventToUnsubscribe!;
    setEventToUnsubscribe(undefined);
    await runEdit(() => thingService.deleteThingSubscription(thing.id, eventName), `Could not delete the subscription to "${eventName}".`);
  };

  return (
    <>
      <TabHeader
        icon="rss"
        title="Subscribed events"
        subtitle="Events of other Things this Thing listens to. Its rules run when one of them arrives."
        count={subscriptions.length}
        actions={canEdit && subscriptions.length > 0 && <Button icon="plus" size="sm" onClick={() => setEditedSubscription(null)}>Subscribe to event</Button>}
      />
      {error && editedSubscription === undefined && <Alert severity="error" title="Error" onRemove={clearError}>{error}</Alert>}

      {subscriptions.length === 0 && (
        <TabEmptyState
          icon="rss"
          title="Not listening to any event"
          message="Subscribe this Thing to the events of other Things so its rules can react to them (e.g. update a property when a sensor changes)."
          action={canEdit && <Button icon="plus" onClick={() => setEditedSubscription(null)}>Subscribe to an event</Button>}
        />
      )}
      <div className={styles.eventGrid}>
        {subscriptions.map((subscription) => {
          const eventName = subscription['otv2:event'];
          const sources = subscription['otv2:source'] ?? [];
          return (
            <div key={eventName} className={styles.dataCard}>
              <div className={`${styles.dataHeader} ${styles.dataHeaderWithActions}`}>
                <span>{eventName}</span>
                {canEdit && (
                  <span>
                    <IconButton name="pen" tooltip="Edit subscription" disabled={isSaving} onClick={() => setEditedSubscription(subscription)} />
                    <IconButton name="trash-alt" tooltip="Unsubscribe" disabled={isSaving} onClick={() => setEventToUnsubscribe(eventName)} />
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gap: '8px' }}>
                <div className={styles.eventPropertyBox}>
                  <span>Sources</span>
                  <strong>{sources.length > 0 ? sources.join(', ') : 'Any Thing'}</strong>
                </div>

                <div className={styles.eventPropertyBox}>
                  <span>Type</span>
                  <strong>{subscription['otv2:type'] || 'application/json'}</strong>
                </div>

                <div className={styles.eventPropertyBox}>
                  <span>Auto-Emit State</span>
                  <strong>{String(!!subscription['otv2:autoEmitState'])}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {editedSubscription !== undefined && (
        <SubscriptionFormModal
          initial={editedSubscription ?? undefined}
          subscribedEvents={subscriptions.map((s) => s['otv2:event'])}
          isSaving={isSaving}
          error={error}
          onSave={saveSubscription}
          onDismiss={closeForm}
        />
      )}
      <ConfirmModal
        isOpen={!!eventToUnsubscribe}
        title="Unsubscribe"
        body={`Stop listening to "${eventToUnsubscribe}"? Rules triggered by this event will no longer run.`}
        confirmText="Unsubscribe"
        onConfirm={unsubscribe}
        onDismiss={() => setEventToUnsubscribe(undefined)}
      />
    </>
  );
};
