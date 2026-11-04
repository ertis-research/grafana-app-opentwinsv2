import { Handle, NodeProps, Position } from "reactflow";
import { getNodeCardStyles } from "../core/nodeCard.styles";
import { useStyles2 } from "@grafana/ui";
import React from "react";

export interface EventNodeData {
  label: string;
  autoEmit?: boolean; // Propiedad específica de los eventos
}

export const EventNode: React.FC<NodeProps<EventNodeData>> = ({ data }) => {
  // Convertimos a booleano por si viene undefined
  const isAutoEmit = !!data.autoEmit;
  const styles = useStyles2(getNodeCardStyles);

  return (
    <div style={styles.wrapper} className={styles.eventBorder}>
      <Handle type="target" position={Position.Left} className={styles.handle}/>

      {/* Node Header con distinto color */}
      <div style={{ ...styles.headerBase, ...styles.eventHeader }}>
        {/* Estereotipo UML */}
        <div style={styles.stereotype}>&laquo;Event&raquo;</div>
        {/* Nombre del Evento */}
        <div style={styles.title}>{data.label}</div>
      </div>

      {/* Node Body (Solo muestra autoEmit) */}
      <div style={styles.propertyList}>
        <div style={{ ...styles.propertyRow, borderBottom: 'none'}}>
          <span><strong>Auto save</strong></span>
          <span style={{ color: isAutoEmit ? '#32d977' : '#d93232', fontWeight: 'bold' }}>
            {isAutoEmit ? 'true' : 'false'}
          </span>
        </div>
      </div>

      <Handle type="source" position={Position.Right} className={styles.handle}/>
    </div>
  );
};

