import React, { useState } from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { Alert, Button, ConfirmModal, IconButton, useStyles2 } from '@grafana/ui';
import { SubscribedEvent, WoTThing } from 'types/wot.types';
import { thingService } from 'services/thingService';
import type { ThingDetailsScene } from '../ThingDetailsScene';
import { useThingEdit } from './useThingEdit';
import { TabEmptyState, TabHeader } from './TabLayout';
import { SubscriptionFormModal } from './SubscriptionFormModal';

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
