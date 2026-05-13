import { useStyles2 } from "@grafana/ui";
import React from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { getNodesStyles } from "./nodes.styles";

export interface OntologyNodeData {
  label: string;
  types: string[];
  expanded: boolean;
  color: string;
  hasChildren: boolean;
  properties: Record<string, any>;
  rawId: string;
  dimmed: boolean;
}

export const OntologyNode: React.FC<NodeProps<OntologyNodeData>> = ({ data, selected }) => {
  const styles = useStyles2(getNodesStyles);
  const nodeColor = data.color || '#999';

  // Función para formatear valores en caso de que las propiedades contengan valores por defecto
  const formatValue = (value: any) => {
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    return String(value);
  };

  return (
    <div
      className={`${styles.ontologyWrapper} ${selected ? styles.ontologySelected : ''} ${data.dimmed ? styles.ontologyDimmed : ''}`}
      style={{
        borderColor: selected ? styles.edge : nodeColor,
      }}
    >
      <Handle type="target" position={Position.Top} className={styles.handle} />

      <div style={{ ...styles.headerBase, backgroundColor: nodeColor }}>
        {data.types && data.types.length > 0 && (
          <div style={styles.stereotype}>&laquo; {data.types.join(', ')} &raquo;</div>
        )}
        <div style={styles.title}>{data.label}</div>
      </div>

      {data.properties && Object.keys(data.properties).length > 0 && (
        <div style={styles.propertyList}>
          {Object.entries(data.properties).map(([key, propValue], idx) => {
            const isLast = idx === Object.keys(data.properties).length - 1;

            return (
              <div key={key} style={{ ...styles.propertyRow, borderBottom: isLast ? 'none' : styles.propertyRow.borderBottom }}>
                <div style={styles.propertyColName}>
                  <span style={styles.propertyName}>{key}</span>
                </div>
                <div style={{ ...styles.propertyColValue, color: '#2b2b2b' }}>
                  {/* Si la propiedad trae valor por defecto o description, lo renderiza, si no, un guion */}
                  {propValue !== undefined ? formatValue(propValue) : '-'}
                </div>
              </div>
            );
          })}
        </div>
      )}


      <Handle type="source" position={Position.Bottom} className={styles.handle} />
    </div>
  );
};
