import { useStyles2 } from '@grafana/ui';
import React from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { StateWrapper } from 'services/thingService';
import { TabEmptyState, TabHeader } from './TabLayout';

export const PropertiesTab: React.FC<{ thing: any, thingState: StateWrapper}> = ({ thing, thingState }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const properties = Object.entries(thing.properties ?? {}) as Array<[string, any]>;

  const renderJsonBlock = (data: any) => (
    <pre className={styles.schemaBlock}>
      {JSON.stringify(data, null, 2)}
    </pre>
  );

  // Helper function to format the ISO date string into a readable format
  const formatTimestamp = (isoString?: string) => {
    if (!isoString) { return 'Waiting...'; }
    try {
      return new Date(isoString).toLocaleString();
    } catch {
      return isoString;
    }
  };

  return (
    <>
      <TabHeader
        icon="sliders-v-alt"
        title="Properties"
        subtitle="State of this Thing, with the last value received for each property."
        count={properties.length}
        actions={
          <span className={styles.metadataWrapper}>
            {thingState.meta?.isUpdating && <span className={styles.updatingWarning}>Thing is updating</span>}
            <span>Last state fetch: {formatTimestamp(thingState.meta?.lastUpdate)}</span>
          </span>
        }
      />
      {properties.length === 0 && (
        <TabEmptyState
          icon="sliders-v-alt"
          title="No properties"
          message="This Thing does not declare any property. Properties are defined in its Thing Description, under properties."
        />
      )}
      <div className={styles.innerScroll}>
        {properties.map(([key, prop]) => {
        // Retrieve the current state object for this specific property key
        const currentState = thingState.data?.[key];
        
        return (
          <div key={key} className={`${styles.dataCard} ${styles.noFlex}`}>
            <div className={styles.dataHeader}>
              {key} 
              {prop.readOnly && <span style={{ marginLeft: '8px', color: '#ff9830', fontSize: '11px' }}>(Read Only)</span>}
            </div>
            
            <div style={{ display: 'grid', gap: '12px' }}>
              
              {/* State Display Block */}
              <div className={styles.eventPropertyBox} style={{ flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span><strong>Current Value:</strong></span>
                  <span className={styles.valueHighlight}>
                    {currentState?.value !== undefined ? JSON.stringify(currentState.value) : 'Waiting for state...'}
                  </span>
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px' }}>
                  <span><strong>Last Update:</strong></span>
                  <span>{formatTimestamp(currentState?.lastUpdate)}</span>
                </div>
              </div>

              {/* Property Metadata */}
              <div><strong>Data Type:</strong> <span className={styles.badge}>{prop.type || 'unknown'}</span></div>
              
              {prop.description && (
                <div><strong>Description:</strong> {prop.description}</div>
              )}

              {prop['otv2:jsonLogic'] && (
                <div style={{ marginTop: '8px' }}>
                  <strong>Logic:</strong>
                  {renderJsonBlock(prop['otv2:jsonLogic'])}
                </div>
              )}
            </div>
          </div>
        );
      })}
      </div>
    </>
  );
};
