import React, { useEffect, useMemo, useState } from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { Alert, Button, Icon, useStyles2 } from '@grafana/ui';
import { ThingDescriptionGraph, ThingGraphEditing } from 'components/Graph/thingDescription/ThingDescriptionGraph';
import { StateWrapper } from 'services/thingService';
import { WoTThing } from 'types/wot.types';
import { thingOverviewUrl } from 'utils/utils.routing';
import type { ThingDetailsScene } from '../ThingDetailsScene';
import { applyGraphEdits, pendingSubscriptionKeys } from './overview/graphEdits';
import { RuleEditorModal } from './rules/RuleEditorModal';
import { SubscriptionFormModal } from './SubscriptionFormModal';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';

// In a new tab, so a misclick does not lose the exploration of the current graph
const openThingOverview = (thingId: string) => window.open(thingOverviewUrl(thingId), '_blank', 'noopener');

/** Asks the browser to confirm before closing or reloading the page while there are unsaved changes. */
function useWarnBeforeUnload(hasUnsavedChanges: boolean) {
  useEffect(() => {
    if (!hasUnsavedChanges) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedChanges]);
}

/**
 * Graph whose subscriptions and rules can be edited. Changes are kept as a draft in the scene (so they
 * survive switching tabs) and saved together with a single PUT of the Thing Description.
 */
const EditableThingGraph = ({ thing, thingState, scene }: { thing: WoTThing; thingState: StateWrapper; scene: ThingDetailsScene }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const { graphEdits, isSavingGraphEdits, graphEditsError } = scene.useState();
  // Event of the rule being created from the graph; the editor is closed while it is undefined
  const [ruleEvent, setRuleEvent] = useState<string>();
  const [isCreatingSubscription, setIsCreatingSubscription] = useState(false);

  const draftThing = useMemo(() => applyGraphEdits(thing, graphEdits), [thing, graphEdits]);
  const pendingSubscriptions = useMemo(() => pendingSubscriptionKeys(graphEdits), [graphEdits]);
  const editing: ThingGraphEditing = useMemo(
    () => ({
      subscribe: (ownerThingId, eventName) => scene.addGraphEdit({ kind: 'subscribe', event: eventName, source: ownerThingId }),
      unsubscribe: (eventName, source) => scene.addGraphEdit({ kind: 'unsubscribe', event: eventName, source }),
      addRule: setRuleEvent,
      setAutoEmitState: (eventName, autoEmitState) => scene.addGraphEdit({ kind: 'setAutoEmitState', event: eventName, autoEmitState }),
      createSubscription: () => setIsCreatingSubscription(true),
      pendingSubscriptions,
    }),
    [scene, pendingSubscriptions]
  );
  useWarnBeforeUnload(graphEdits.length > 0);

  const toolbar = (graphEdits.length > 0 || graphEditsError) && (
    <div className={styles.draftBar}>
      {graphEdits.length > 0 && (
        <div className={styles.draftBarRow}>
          <Icon name="edit" />
          <span>
            {graphEdits.length} unsaved {graphEdits.length === 1 ? 'change' : 'changes'}
          </span>
          <Button size="sm" variant="secondary" fill="outline" onClick={scene.discardGraphEdits} disabled={isSavingGraphEdits}>
            Discard
          </Button>
          <Button size="sm" icon={isSavingGraphEdits ? 'spinner' : 'save'} onClick={scene.saveGraphEdits} disabled={isSavingGraphEdits}>
            Save
          </Button>
        </div>
      )}
      {graphEditsError && <Alert severity="error" title={graphEditsError} onRemove={() => scene.setState({ graphEditsError: undefined })} />}
    </div>
  );

  return (
    <>
      {/* A different Thing starts a fresh exploration of the graph */}
      <ThingDescriptionGraph
        key={thing.id}
        thing={draftThing}
        thingState={thingState}
        onOpenThing={openThingOverview}
        editing={editing}
        toolbar={toolbar}
      />
      {ruleEvent !== undefined && (
        <RuleEditorModal
          // The draft, so a subscription added in the graph counts as subscribed
          thing={draftThing}
          initialEvent={ruleEvent}
          isSaving={false}
          onSave={(name, rule) => {
            scene.addGraphEdit({ kind: 'addRule', name, rule });
            setRuleEvent(undefined);
          }}
          onDismiss={() => setRuleEvent(undefined)}
        />
      )}
      {isCreatingSubscription && (
        <SubscriptionFormModal
          subscribedEvents={(draftThing['otv2:subscribedEvents'] ?? []).map((s) => s['otv2:event'])}
          onSave={(subscription) => {
            scene.addGraphEdit({ kind: 'saveSubscription', subscription });
            setIsCreatingSubscription(false);
          }}
          onDismiss={() => setIsCreatingSubscription(false)}
        />
      )}
    </>
  );
};

export const OverviewTab: React.FC<{ thing: WoTThing; thingState: StateWrapper; scene?: ThingDetailsScene }> = ({ thing, thingState, scene }) => {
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
        {/* Viewers get the read-only graph: it has no edit entries and no draft to save */}
        {scene && getOpenTwinsPermissions().canEdit ? (
          <EditableThingGraph thing={thing} thingState={thingState} scene={scene} />
        ) : (
          <ThingDescriptionGraph key={thing.id} thing={thing} thingState={thingState} onOpenThing={openThingOverview} />
        )}
      </div>
    </>
  );
};
