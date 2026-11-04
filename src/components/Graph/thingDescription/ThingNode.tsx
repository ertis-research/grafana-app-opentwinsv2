import { Input, useStyles2 } from "@grafana/ui";
import React, { useState } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { getNodeCardStyles } from "../core/nodeCard.styles";

export interface ThingNodeData {
  label: string;
  thingId: string;
  description?: string;
  properties: Record<string, any>;
  links?: any[];
  state?: Record<string, { value: any; lastUpdate: string }>;
  isExternal?: boolean;

  isDraft?: boolean;
  onSave?: (id: string, newLabel: string) => void;
  onCancel?: (id: string) => void;
}

export const ThingNode: React.FC<NodeProps<ThingNodeData>> = ({ id, data }) => {
  const styles = useStyles2(getNodeCardStyles);

  const [editMode, setEditMode] = useState<boolean>(!!data.isDraft);
  const [inputValue, setInputValue] = useState(data.label || '');

  const handleSave = () => {
    if (!inputValue.trim()) {
      data.onCancel?.(id); // Si lo deja vacío, destruye el nodo
    } else {
      data.onSave?.(id, inputValue); // Si hay texto, lo guarda
      setEditMode(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { handleSave(); }
    if (e.key === 'Escape') {
      if (data.isDraft) { data.onCancel?.(id); }
      else { setEditMode(false); }
    }
  };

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

  const getThingInternal = <div style={styles.wrapper} className={styles.thingBorder}>
    <Handle type="target" position={Position.Left} className={styles.handle}/>

    {/* Node Header */}
    <div
      style={{ ...styles.headerBase, ...styles.thingHeader }}
      onDoubleClick={() => setEditMode(true)} // Activa edición con doble click
    >
      <div style={styles.stereotype}>&laquo;Thing&raquo;</div>

      {editMode ? (
        <div className="nodrag" style={{ marginTop: '4px', width: '100%' }}>
          <Input
            autoFocus
            value={inputValue}
            onChange={(e) => setInputValue(e.currentTarget.value)}
            onBlur={handleSave}
            onKeyDown={handleKeyDown}
            placeholder="Enter Thing ID"
          />
        </div>
      ) : (
        <div>
          <div style={styles.title}>{data.label}</div>
          <div style={styles.subtitle}>{data.thingId}</div>
        </div>
      )}
    </div>

    {/* Node Body (Properties/Attributes) */}
    <div style={styles.propertyList}>
      {Object.entries(data.properties ?? []).map(([key, propValue], idx) => {
        const propertyState = data.state?.[key];
        const currentValue = propertyState?.value;
        const hasValue = currentValue !== undefined && currentValue !== null;
        const isLast = idx === Object.keys(data.properties ?? []).length - 1;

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

      {Object.keys(data.properties ?? []).length === 0 && (
        <div style={styles.noProperties}>
          No properties
        </div>
      )}
    </div>

    <Handle type="source" position={Position.Right} className={styles.handle}/>
  </div>;

  const getThingExternal = <div style={styles.wrapper} className={styles.externalThingBorder}>
    <Handle type="target" position={Position.Left} className={styles.handle}/>
    <div style={{ ...styles.headerBase, ...styles.externalThingHeader }}>
      <div style={styles.stereotype}>&laquo;Thing&raquo;</div>
      <div style={styles.title}>{data.label}</div>
    </div>
  </div>;


  return data.isExternal ? getThingExternal : getThingInternal;
};
