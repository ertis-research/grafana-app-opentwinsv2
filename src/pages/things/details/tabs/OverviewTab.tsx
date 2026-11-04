import React from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { useStyles2 } from '@grafana/ui';
import { ThingDescriptionGraph } from 'components/Graph/thingDescription/ThingDescriptionGraph';
import { StateWrapper } from 'services/thingService';
import { thingOverviewUrl } from 'utils/utils.routing';

// In a new tab, so a misclick does not lose the exploration of the current graph
const openThingOverview = (thingId: string) => window.open(thingOverviewUrl(thingId), '_blank', 'noopener');

export const OverviewTab: React.FC<{ thing: any, thingState: StateWrapper }> = ({ thing, thingState }) => {
  const styles = useStyles2(getThingDetailsStyles);

  return (
    <>
      {thing.description && (
        <div className={styles.compactDescription}>
          <span className={styles.compactDescriptionLabel}>Description</span>
          <span>{thing.description}</span>
        </div>
      )}
      <div className={styles.reactFlowContainer}>
        {/* A different Thing starts a fresh exploration of the graph */}
        <ThingDescriptionGraph key={thing.id} thing={thing} thingState={thingState} onOpenThing={openThingOverview} />
      </div>
    </>
  );
};
