import { Handle, NodeProps, Position } from "reactflow";
import { getNodeCardStyles } from "../core/nodeCard.styles";
import { Icon, useStyles2 } from "@grafana/ui";
import React, { useContext } from "react";
import { ThingGraphActionsContext } from "./ThingNode";

export interface EventNodeData {
  label: string;
  /** `@type`s of the event affordance, shown as «stereotype». */
  types?: string[];
  description?: string;
  /** Type of the event payload (`data.type`), unknown when only a subscriber references the event. */
  dataType?: string;
  /** Id of the emitting Thing, as written in `otv2:source`. Unknown for events with no known emitter. */
  ownerThingId?: string;
  /** The event belongs to the Thing whose page is open, which cannot subscribe to itself. */
  isOwnedByRoot: boolean;
  /** The Thing whose page is open already listens to this event (from this emitter or from any). */
  rootListens: boolean;
}

/** Whether the root Thing can be subscribed to this event from the graph. */
export const canSubscribeRootTo = (data: EventNodeData): data is EventNodeData & { ownerThingId: string } =>
  !!data.ownerThingId && !data.isOwnedByRoot && !data.rootListens;

export const EventNode: React.FC<NodeProps<EventNodeData>> = ({ data }) => {
  const styles = useStyles2(getNodeCardStyles);
  const { subscribeToEvent } = useContext(ThingGraphActionsContext);
  const types = data.types ?? [];

  return (
    <div className={styles.nodeRoot}>
      <div style={styles.wrapper} className={styles.eventBorder}>
        <Handle type="target" position={Position.Left} className={styles.handle}/>

        <div style={{ ...styles.headerBase, ...styles.eventHeader, borderBottom: data.dataType ? styles.headerBase.borderBottom : 'none' }}>
          <div>
            <span className={styles.kindBubble}>Event</span>
          </div>
          {types.length > 0 && <div style={styles.stereotype}>&laquo;{types.join(', ')}&raquo;</div>}
          <div style={styles.title} title={data.description}>{data.label}</div>
        </div>

        {data.dataType && (
          <div style={styles.propertyList}>
            <div style={{ ...styles.propertyRow, borderBottom: 'none' }}>
              <span style={styles.propertyName}>Payload</span>
              <span style={{ ...styles.propertyColValue, color: '#777' }}>{data.dataType}</span>
            </div>
          </div>
        )}

        <Handle type="source" position={Position.Right} className={styles.handle}/>
      </div>

      {subscribeToEvent && canSubscribeRootTo(data) && (
        <div className={`nodrag nopan hide-node-btn ${styles.nodeActions} ${styles.revealOnHover}`}>
          <button
            className={styles.actionButton}
            title="Subscribe the Thing of this page to this event"
            onClick={(e) => { e.stopPropagation(); subscribeToEvent(data.ownerThingId, data.label); }}
          >
            <Icon name="plus" size="sm" /> Subscribe
          </button>
        </div>
      )}
    </div>
  );
};
