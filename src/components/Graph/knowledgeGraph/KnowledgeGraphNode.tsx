import { useStyles2 } from "@grafana/ui";
import React, { useContext } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { getNodeCardStyles } from "../core/nodeCard.styles";
import { ExplorerActionsContext } from "./ExplorerActionsContext";
import { ExplorerNodeActions } from "./ExplorerNodeActions";
import { NodePropertyTable } from "./NodePropertyTable";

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
  const { onHide } = useContext(ExplorerActionsContext);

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

        <NodePropertyTable properties={data.properties} />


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
      <ExplorerNodeActions id={id} hiddenChildren={data.hiddenChildren} />
    </div>
  );
};

export const knowledgeGraphNodeTypes = { [KNOWLEDGE_GRAPH_NODE]: KnowledgeGraphNode };
