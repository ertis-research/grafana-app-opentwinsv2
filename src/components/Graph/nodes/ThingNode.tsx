import { useStyles2 } from "@grafana/ui";
import React from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { getNodesStyles } from "./nodes.styles";

export interface ThingNodeData {
  label: string;
  description?: string;
  properties: Record<string, any>;
  state?: Record<string, { value: any; lastUpdate: string }>;
  isExternal?: boolean;
}

export const ThingNode: React.FC<NodeProps<ThingNodeData>> = ({ data }) => {
  const styles = useStyles2(getNodesStyles);

  const formatValue = (value: any) => {
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    return String(value);
  };

  const formatDate = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleString();
    } catch (e) {
      return isoString;
    }
  };

  const getThingInternal = <div style={ styles.wrapper } className={styles.thingBorder}>
    <Handle type="target" position={Position.Left} />

    {/* Node Header */}
    <div style={{ ...styles.headerBase, ...styles.thingHeader }}>
      <div style={styles.stereotype}>&laquo;Thing&raquo;</div>
      <div style={styles.title}>{data.label}</div>
    </div>

    {/* Node Body (Properties/Attributes) */}
    <div style={styles.propertyList}>
      {Object.entries(data.properties).map(([key, propValue], idx) => {
        const propertyState = data.state?.[key];
        const currentValue = propertyState?.value;
        const hasValue = currentValue !== undefined && currentValue !== null;
        const isLast = idx === Object.keys(data.properties).length - 1;

        return (
          <div key={key} style={{ ...styles.propertyRow, borderBottom: isLast ? 'none' : styles.propertyRow.borderBottom }}>

            {/* COLUMNA 1: Nombre y Tipo */}
            <div style={styles.propertyColName}>
              <span style={styles.propertyName}>{key}</span>
              <span style={styles.propertyType}>{propValue.type || 'any'}</span>
            </div>

            {/* COLUMNA 2: Valor actual */}
            <div
              style={{
                ...styles.propertyColValue,
                color: hasValue ? '#2b2b2b' : '#999',
                cursor: hasValue && propertyState?.lastUpdate ? 'help' : 'default',
              }}
              title={propertyState?.lastUpdate ? `Last update: ${formatDate(propertyState.lastUpdate)}` : undefined}
            >
              {hasValue ? formatValue(currentValue) : '-'}
            </div>

          </div>
        );
      })}

      {Object.keys(data.properties).length === 0 && (
        <div style={styles.noProperties}>
          No properties
        </div>
      )}
    </div>

    <Handle type="source" position={Position.Right} />
  </div>;

  const getThingExternal = <div style={styles.wrapper} className={styles.externalThingBorder}>
    <Handle type="target" position={Position.Left} />
    <div style={{ ...styles.headerBase, ...styles.externalThingHeader }}>
      <div style={styles.stereotype}>&laquo;Thing&raquo;</div>
      <div style={styles.title}>{data.label}</div>
    </div>
  </div>;


  return data.isExternal ? getThingExternal : getThingInternal;
};
