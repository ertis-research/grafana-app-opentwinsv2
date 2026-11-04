import { ClickOutsideWrapper, Menu, useStyles2 } from "@grafana/ui";
import React, { useContext, useState } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { getNodeCardStyles } from "../core/nodeCard.styles";
import { ExplorerActionsContext } from "./ExplorerActionsContext";

export interface KnowledgeGraphNodeData {
  label: string;
  types: string[];
  expanded: boolean;
  color: string;
  hasChildren: boolean;
  properties: Record<string, any>;
  rawId: string;
  dimmed: boolean;
  hiddenChildren: number;
  childCount: number;
  hasParents: boolean;
}

/** Node type id of the knowledge graph nodes, set by the JSON-LD parser. */
export const KNOWLEDGE_GRAPH_NODE = 'knowledgeGraphNode';

export const KnowledgeGraphNode: React.FC<NodeProps<KnowledgeGraphNodeData>> = ({ id, data, selected }) => {
  const styles = useStyles2(getNodeCardStyles);
  const nodeColor = data.color || '#999';
  const { onExpand, onCollapse, onHide, collapsible, getHiddenByPredicate, hiddenPredicates } = useContext(ExplorerActionsContext);
  const canCollapse = collapsible.has(id);
  const [expandMenu, setExpandMenu] = useState<Array<{ predicate: string; count: number }> | null>(null);

  // Con un solo predicado se expande directamente; con varios se elige en un menú
  const onExpandClick = () => {
    const groups = getHiddenByPredicate(id);
    if (groups.length <= 1) { onExpand(id); } else { setExpandMenu(groups); }
  };
  const expandWith = (predicate?: string) => {
    setExpandMenu(null);
    onExpand(id, predicate);
  };

  // Función para formatear valores en caso de que las propiedades contengan valores por defecto
  const formatValue = (value: any) => {
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    return String(value);
  };

  return (
    <div className={styles.nodeRoot}>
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
      {data.hasParents && (
        <button
          className={`nodrag nopan hide-node-btn ${styles.hideButton}`}
          title="Hide node"
          onClick={(e) => { e.stopPropagation(); onHide(id); }}
        >
          ×
        </button>
      )}
      {(data.hiddenChildren > 0 || canCollapse) && (
        <div className={`nodrag nopan ${styles.nodeActions}`}>
          {canCollapse && (
            <button
              className={styles.actionButton}
              title="Hide children"
              onClick={(e) => { e.stopPropagation(); onCollapse(id); }}
            >
              −
            </button>
          )}
          {data.hiddenChildren > 0 && (
            <button
              className={styles.actionButton}
              title={`Show children (${data.hiddenChildren} hidden)`}
              onClick={(e) => { e.stopPropagation(); onExpandClick(); }}
            >
              + {data.hiddenChildren}
            </button>
          )}
          {expandMenu && (
            <ClickOutsideWrapper onClick={() => setExpandMenu(null)}>
              <div className={`nowheel ${styles.expandMenu}`} onClick={(e) => e.stopPropagation()}>
                <Menu header="Show children">
                  <Menu.Item label={`All (${data.hiddenChildren})`} icon="plus" onClick={() => expandWith()} />
                  <Menu.Divider />
                  {expandMenu.map(({ predicate, count }) => (
                    <Menu.Item
                      key={predicate}
                      label={`${predicate} (${count})`}
                      icon={hiddenPredicates.has(predicate) ? 'eye-slash' : 'arrow-right'}
                      description={hiddenPredicates.has(predicate) ? 'Relation hidden by filter' : undefined}
                      onClick={() => expandWith(predicate)}
                    />
                  ))}
                </Menu>
              </div>
            </ClickOutsideWrapper>
          )}
        </div>
      )}
    </div>
  );
};

export const knowledgeGraphNodeTypes = { [KNOWLEDGE_GRAPH_NODE]: KnowledgeGraphNode };
