import React from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { useStyles2 } from '@grafana/ui';
import { WoTThing } from 'types/wot.types';
import { TabEmptyState, TabHeader } from './TabLayout';

export const EventsTab: React.FC<{ thing: WoTThing }> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const events = Object.entries(thing.events ?? {}) as Array<[string, any]>;

  return (
    <>
      <TabHeader icon="bell" title="Emitted events" subtitle="Notifications this Thing emits, which other Things can subscribe to." count={events.length} />
      {events.length === 0 ? (
        <TabEmptyState
          icon="bell"
          title="No emitted events"
          message="This Thing does not declare any event. Events are defined in its Thing Description, under events."
        />
      ) : (
        <div className={styles.eventGrid}>
          {events.map(([eventName, eventDef]) => (
            <div key={eventName} className={styles.dataCard}>
              <div className={styles.dataHeader}>{eventName}</div>
              {eventDef.description && <p style={{ margin: 0, fontSize: '13px' }}>{eventDef.description}</p>}
              {eventDef.data && (
                <div>
                  <strong>Event payload</strong>
                  <pre className={styles.schemaBlock}>{JSON.stringify(eventDef.data, null, 2)}</pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
};
