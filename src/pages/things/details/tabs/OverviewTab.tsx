import React from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { useStyles2 } from '@grafana/ui';
import { ThingDescriptionGraph } from 'components/Graph/thingDescription/ThingDescriptionGraph';
import { StateWrapper } from 'services/thingService';

export const OverviewTab: React.FC<{ thing: any, thingState: StateWrapper }> = ({ thing, thingState }) => {
  const styles = useStyles2(getThingDetailsStyles);

  return (
    <>
      {thing.description && (
        <div className={styles.dataCard} style={{flex: "none"}}>
          <div className={styles.dataHeader}>Description</div>
          <p style={{ margin: 0 }}>{thing.description}</p>
        </div>
      )}
      <div className={styles.reactFlowContainer}>
        <ThingDescriptionGraph thing={thing} thingState={thingState} />
      </div>
    </>
  );
};
