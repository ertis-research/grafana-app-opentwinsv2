import React from 'react';
import { getThingDetailsStyles } from '../thingDetailsScene.styles';
import { useStyles2 } from '@grafana/ui';

export const SubscribedEventsTab: React.FC<{ thing: any }> = ({ thing }) => {
  const styles = useStyles2(getThingDetailsStyles);
  
    return (
    <>
      <h3>Subscribed Events (otv2)</h3>
      <div className={styles.eventGrid}>
        {thing['otv2:subscribedEvents'].map((event: any, index: number) => (
          <div key={index} className={styles.dataCard}>
            <div className={styles.dataHeader}>
              Target: {event['otv2:event']}
            </div>
            
            <div style={{ display: 'grid', gap: '8px' }}>
              <div className={styles.eventPropertyBox}>
                <span>Type</span>
                <strong>{event.type || 'Standard'}</strong>
              </div>
              
              <div className={styles.eventPropertyBox}>
                <span>Auto-Emit State</span>
                <strong>{event.autoemitstate !== undefined ? event.autoemitstate.toString() : 'false'}</strong>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
};
