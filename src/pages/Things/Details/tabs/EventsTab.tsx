import React from 'react';
import { getThingDetailsStyles } from '../thingDetailsScene.styles';
import { useStyles2 } from '@grafana/ui';

export const EventsTab: React.FC<{ thing: any }> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  
    const renderJsonBlock = (data: any) => (
    <pre className={styles.codeBlock}>
      {JSON.stringify(data, null, 2)}
    </pre>
  );

  return (
    <>
      <h3>Standard Events</h3>
      <div className={styles.eventGrid}>
        {Object.entries(thing.events).map(([eventName, eventDef]: [string, any]) => (
          <div key={eventName} className={styles.dataCard}>
            <div className={styles.dataHeader}>{eventName}</div>
            {eventDef.description && <p style={{ margin: '0 0 8px 0', fontSize: '13px' }}>{eventDef.description}</p>}
            
            {eventDef.data && (
              <div>
                <strong>Event Payload:</strong>
                {renderJsonBlock(eventDef.data)}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
};
