import React, { useContext } from 'react';
import { Handle, NodeProps, Position } from 'reactflow';
import { Icon, IconName, Spinner, Tooltip, useStyles2 } from '@grafana/ui';
import { getNodeCardStyles } from 'components/Graph/core/nodeCard.styles';
import { ExplorerActionsContext } from 'components/Graph/knowledgeGraph/ExplorerActionsContext';
import { ExplorerNodeActions } from 'components/Graph/knowledgeGraph/ExplorerNodeActions';
import { NodePropertyTable } from 'components/Graph/knowledgeGraph/NodePropertyTable';
import { OVERVIEW_NODE, OverviewNodeData, OverviewNodeKind } from './overviewGraph';
import { getOverviewStyles } from './overview.styles';

/** Colour and icon of each kind, shared by the nodes, the lists and the details panel. */
export const KIND_APPEARANCE: Record<OverviewNodeKind, { label: string; color: string; icon: IconName }> = {
  twin: { label: 'Twin', color: '#8f3bb8', icon: 'sitemap' },
  thing: { label: 'Thing', color: '#3274d9', icon: 'cube' },
  connection: { label: 'Connection', color: '#1f9d8a', icon: 'plug' },
  context: { label: 'Context', color: '#7b8794', icon: 'tag-alt' },
  ontology: { label: 'Ontology', color: '#56a64b', icon: 'book-open' },
};

/**
 * Node of the Overview graph. Expanding, collapsing and hiding use the same explorer actions as the
 * knowledge graph; "×" removes the entities the user added and only hides the rest.
 */
const OverviewNode: React.FC<NodeProps<OverviewNodeData>> = ({ id, data, selected }) => {
  const cardStyles = useStyles2(getNodeCardStyles);
  const styles = useStyles2(getOverviewStyles);
  const { onHide } = useContext(ExplorerActionsContext);
  const appearance = KIND_APPEARANCE[data.kind];

  return (
    <div className={cardStyles.nodeRoot}>
      <div
        className={`${cardStyles.ontologyWrapper} ${styles.node} ${selected ? cardStyles.ontologySelected : ''} ${data.dimmed ? cardStyles.ontologyDimmed : ''}`}
        style={{
          borderColor: appearance.color,
          // Without a Thing behind it, a contextual node is drawn as a dashed outline
          borderStyle: data.kind === 'context' ? 'dashed' : undefined,
          boxShadow: data.highlighted ? `0 0 0 4px ${data.highlightColor ?? appearance.color}` : undefined,
        }}
      >
        <Handle type="target" position={Position.Top} className={cardStyles.handle} />

        <div style={{ ...cardStyles.headerBase, backgroundColor: appearance.color, borderBottom: 'none' }}>
          <div className={cardStyles.kindBubble}>
            <Icon name={appearance.icon} size="xs" /> {appearance.label}
          </div>
          {data.types.length > 0 && <div style={cardStyles.stereotype}>&laquo; {data.types.join(', ')} &raquo;</div>}
          <div style={cardStyles.title} className={styles.nodeTitle} title={data.label}>{data.label}</div>
          {data.label !== data.entityId && (
            <div style={cardStyles.subtitle} className={styles.nodeTitle} title={data.entityId}>{data.entityId}</div>
          )}
        </div>

        <NodePropertyTable properties={data.properties} />

        {(data.isLoading || data.error) && (
          <div className={styles.nodeBody}>
            {data.isLoading && (
              <span className={styles.nodeStatus}>
                <Spinner inline size="xs" /> Loading…
              </span>
            )}
            {data.error && (
              <Tooltip content={data.error}>
                <span className={`${styles.nodeStatus} ${styles.nodeError}`}>
                  <Icon name="exclamation-triangle" size="xs" /> Could not load
                </span>
              </Tooltip>
            )}
          </div>
        )}

        <Handle type="source" position={Position.Bottom} className={cardStyles.handle} />
      </div>

      {data.memberOf.length > 0 && (
        <div className={styles.memberDots}>
          {data.memberOf.map(({ twinId, color }) => (
            <Tooltip key={twinId} content={`Member of ${twinId}`}>
              <span className={styles.memberDot} style={{ backgroundColor: color }} />
            </Tooltip>
          ))}
        </div>
      )}
      <button
        className={`nodrag nopan hide-node-btn ${cardStyles.hideButton}`}
        title={data.removable ? 'Remove from canvas' : 'Hide node'}
        onClick={(e) => {
          e.stopPropagation();
          onHide(id);
        }}
      >
        ×
      </button>
      <ExplorerNodeActions id={id} hiddenChildren={data.hiddenChildren} />
    </div>
  );
};

export const overviewNodeTypes = { [OVERVIEW_NODE]: OverviewNode };
