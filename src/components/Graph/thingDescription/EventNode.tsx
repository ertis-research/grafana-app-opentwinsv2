import { Handle, NodeProps, Position } from "reactflow";
import { getNodeCardStyles } from "../core/nodeCard.styles";
import { useStyles2 } from "@grafana/ui";
import React from "react";

export interface EventNodeData {
  label: string;
  /** `@type`s of the event affordance, shown as «stereotype». */
  types?: string[];
  description?: string;
  /** Type of the event payload (`data.type`), unknown when only a subscriber references the event. */
  dataType?: string;
}

export const EventNode: React.FC<NodeProps<EventNodeData>> = ({ data }) => {
  const styles = useStyles2(getNodeCardStyles);
  const types = data.types ?? [];

  return (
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
  );
};
