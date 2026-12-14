import React from "react";
import { useStyles2 } from "@grafana/ui";
import { getNodeCardStyles } from "../core/nodeCard.styles";

// Función para formatear valores en caso de que las propiedades contengan valores por defecto
const formatValue = (value: any) => (typeof value === 'object' ? JSON.stringify(value) : String(value));

/** Literal properties of a graph node as a two-column table (name, value). Renders nothing without properties. */
export const NodePropertyTable = ({ properties }: { properties?: Record<string, any> }) => {
  const styles = useStyles2(getNodeCardStyles);
  const entries = Object.entries(properties ?? {});
  if (entries.length === 0) {
    return null;
  }
  return (
    <div style={styles.propertyList}>
      {entries.map(([key, propValue], idx) => {
        const isLast = idx === entries.length - 1;
        return (
          <div key={key} style={{ ...styles.propertyRow, borderBottom: isLast ? 'none' : styles.propertyRow.borderBottom }}>
            <div style={styles.propertyColName}>
              <span style={styles.propertyName}>{key}</span>
            </div>
            <div style={{ ...styles.propertyColValue, color: '#2b2b2b' }} title={propValue !== undefined ? formatValue(propValue) : undefined}>
              {/* Si la propiedad trae valor por defecto o description, lo renderiza, si no, un guion */}
              {propValue !== undefined ? formatValue(propValue) : '-'}
            </div>
          </div>
        );
      })}
    </div>
  );
};
