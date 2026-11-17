import React, { createContext, useContext } from 'react';
import { ControlPosition, Handle, NodeProps, NodeResizeControl, Position, ResizeControlVariant, useStore } from 'reactflow';
import { Icon, IconName, Spinner, Tooltip, useStyles2 } from '@grafana/ui';
import { getNodeCardStyles } from 'components/Graph/core/nodeCard.styles';
import { ExplorerActionsContext } from 'components/Graph/knowledgeGraph/ExplorerActionsContext';
import { ExplorerNodeActions } from 'components/Graph/knowledgeGraph/ExplorerNodeActions';
import { NodePropertyTable } from 'components/Graph/knowledgeGraph/NodePropertyTable';
import { OVERVIEW_NODE, OverviewNodeKind } from './overviewGraph';
import { OverviewViewNodeData, TWIN_BOX, TWIN_BOX_CONTROLS, TWIN_BOX_HEADER_HEIGHT, TWIN_BOX_MIN_WIDTH } from './overviewView';
import { CONTEXT_COLOR, EXISTING_THING_COLOR } from 'pages/twins/form/TwinFormNodes';
import { getOverviewStyles } from './overview.styles';

/**
 * Colour and icon of each kind, shared by the nodes, the lists and the details panel. Things and
 * contextual nodes keep the colours of the twin creator, so a twin looks the same in both pages; twin
 * boxes take a warm colour none of their members use, so a box is told apart at a glance.
 */
export const KIND_APPEARANCE: Record<OverviewNodeKind, { label: string; color: string; icon: IconName }> = {
  twin: { label: 'Twin', color: '#e0752d', icon: 'sitemap' },
  thing: { label: 'Thing', color: EXISTING_THING_COLOR, icon: 'cube' },
  connection: { label: 'Connection', color: '#1f9d8a', icon: 'plug' },
  context: { label: 'Context', color: CONTEXT_COLOR, icon: 'tag-alt' },
  ontology: { label: 'Ontology', color: '#56a64b', icon: 'book-open' },
};

/** On-screen thickness of the resize strips along the borders of a twin box, whatever the zoom. */
const RESIZE_GRIP_SIZE = 8;
const RESIZE_EDGES: ControlPosition[] = ['top', 'right', 'bottom', 'left'];
const RESIZE_CORNERS: ControlPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

/** Actions of the Overview nodes that go beyond the explorer ones. */
export interface OverviewNodeActions {
  /** Called when the user finishes resizing a twin box, with its new size. */
  onResizeBox: (boxId: string, size: { width: number; height: number }) => void;
  /** Moves the view from a reference card to the box of the twin it stands for. */
  onGoToReferencedBox: (referenceId: string) => void;
}

export const OverviewNodeActionsContext = createContext<OverviewNodeActions>({ onResizeBox: () => {}, onGoToReferencedBox: () => {} });

/** Spinner or error of an entity whose data is being fetched or could not be; `onColor` over a coloured header. */
const LoadStatus = ({ data, onColor = false }: { data: OverviewViewNodeData; onColor?: boolean }) => {
  const styles = useStyles2(getOverviewStyles);
  return (
    <>
      {data.isLoading && (
        <span className={`${styles.nodeStatus} ${onColor ? styles.statusOnColor : ''}`}>
          <Spinner inline size="xs" /> Loading…
        </span>
      )}
      {data.error && (
        <Tooltip content={data.error}>
          <span className={`${styles.nodeStatus} ${onColor ? styles.statusOnColor : styles.nodeError}`}>
            <Icon name="exclamation-triangle" size="xs" /> Could not load
          </span>
        </Tooltip>
      )}
    </>
  );
};

/**
 * "×" (remove an added entity, hide anything else) and the "−"/"+N" explorer buttons of a node. The "×"
 * shows while the node is hovered, or always with `revealHide`.
 */
const NodeControls = ({ id, data, revealHide = false }: { id: string; data: OverviewViewNodeData; revealHide?: boolean }) => {
  const cardStyles = useStyles2(getNodeCardStyles);
  const { onHide } = useContext(ExplorerActionsContext);
  return (
    <>
      <button
        className={`nodrag nopan hide-node-btn ${cardStyles.hideButton}`}
        style={revealHide ? { opacity: 1 } : undefined}
        title={data.removable ? 'Remove from canvas' : 'Hide node'}
        onClick={(e) => {
          e.stopPropagation();
          onHide(id);
        }}
      >
        ×
      </button>
      <ExplorerNodeActions id={id} hiddenChildren={data.hiddenChildren} />
    </>
  );
};

/**
 * Card of a Thing, contextual node or ontology (inside a twin box, it is that twin's copy of it), or a
 * reference to a twin whose box is drawn elsewhere. Expanding, collapsing and hiding use the same
 * explorer actions as the knowledge graph.
 */
const OverviewNode: React.FC<NodeProps<OverviewViewNodeData>> = ({ id, data, selected }) => {
  const cardStyles = useStyles2(getNodeCardStyles);
  const styles = useStyles2(getOverviewStyles);
  const appearance = KIND_APPEARANCE[data.kind];
  const { onGoToReferencedBox } = useContext(OverviewNodeActionsContext);

  return (
    <div className={cardStyles.nodeRoot}>
      <div
        className={`${cardStyles.ontologyWrapper} ${styles.node} ${selected ? cardStyles.ontologySelected : ''} ${data.dimmed ? cardStyles.ontologyDimmed : ''}`}
        style={{
          borderColor: appearance.color,
          boxShadow: data.highlighted ? `0 0 0 4px ${appearance.color}66` : undefined,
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
          {data.isReference && (
            <button
              className={`nodrag nopan ${cardStyles.kindBubble} ${styles.goToBoxButton}`}
              title="Its box is drawn apart: center the view on it"
              onClick={(e) => {
                e.stopPropagation();
                onGoToReferencedBox(id);
              }}
            >
              <Icon name="arrow-right" size="xs" /> Go to twin box
            </button>
          )}
        </div>

        <NodePropertyTable properties={data.properties} />

        {(data.isLoading || data.error) && (
          <div className={styles.nodeBody}>
            <LoadStatus data={data} />
          </div>
        )}

        <Handle type="source" position={Position.Bottom} className={cardStyles.handle} />
      </div>

      <NodeControls id={id} data={data} />
    </div>
  );
};

/**
 * A twin drawn as a box: a header with the twin itself and, below it, the cards of its members and
 * the boxes of its nested twins (React Flow children through `parentId`). The layout sizes the box
 * to its contents; collapsed, it is just the header. Its buttons and resize borders are drawn by
 * `TwinBoxControlsNode`, one layer up.
 */
const TwinBoxNode: React.FC<NodeProps<OverviewViewNodeData>> = ({ data, selected }) => {
  const cardStyles = useStyles2(getNodeCardStyles);
  const styles = useStyles2(getOverviewStyles);
  const { color, icon, label } = KIND_APPEARANCE.twin;

  return (
    <div className={`${cardStyles.nodeRoot} ${styles.twinBoxRoot}`}>
      <div
        className={`${styles.twinBox} ${selected ? styles.twinBoxSelected : ''} ${data.dimmed ? cardStyles.ontologyDimmed : ''}`}
        style={{ borderColor: color, boxShadow: data.highlighted ? `0 0 0 4px ${color}66` : undefined }}
      >
        <Handle type="target" position={Position.Top} className={cardStyles.handle} />
        <div className={styles.twinBoxHeader} style={{ backgroundColor: color, height: TWIN_BOX_HEADER_HEIGHT }}>
          <div className={styles.twinBoxHeaderLine}>
            {/* On one line with the «stereotype», which the header line already spaces */}
            <span className={cardStyles.kindBubble} style={{ marginBottom: 0 }}>
              <Icon name={icon} size="xs" /> {label}
            </span>
            {data.types.length > 0 && <span style={cardStyles.stereotype}>&laquo; {data.types.join(', ')} &raquo;</span>}
            <LoadStatus data={data} onColor />
          </div>
          <div style={cardStyles.title} className={styles.nodeTitle} title={data.entityId}>{data.label}</div>
        </div>
        <Handle type="source" position={Position.Bottom} className={cardStyles.handle} />
      </div>
    </div>
  );
};

/** Data of the controls layer of a twin box. */
export interface TwinBoxControlsData {
  boxId: string;
  box: OverviewViewNodeData;
  /** The box is hovered or selected: its "×" shows (it is only revealed on hover on other nodes). */
  showHide: boolean;
}

/**
 * Buttons ("×", "−", "+N") and resize borders of a twin box, as a node of their own drawn over the
 * box and above the edges. Inside a box the edges must be above the box so they can be grabbed, and
 * a single node cannot be both below and above them: without this layer, an edge crossing a button or
 * a border took its clicks. Everything else lets the pointer through to the box, which still drags.
 */
const TwinBoxControlsNode: React.FC<NodeProps<TwinBoxControlsData>> = ({ data }) => {
  const styles = useStyles2(getOverviewStyles);
  const { onResizeBox } = useContext(OverviewNodeActionsContext);
  const zoom = useStore((state) => state.transform[2]);
  const gripSize = RESIZE_GRIP_SIZE / zoom;
  const onResizeEnd = (_event: unknown, { width, height }: { width: number; height: number }) => onResizeBox(data.boxId, { width, height });
  const resizeProps = { nodeId: data.boxId, minWidth: TWIN_BOX_MIN_WIDTH, minHeight: TWIN_BOX_HEADER_HEIGHT, onResizeEnd };

  return (
    <div className={styles.twinBoxControls}>
      {/* Thin invisible strips along the borders and corners show the resize cursor */}
      {RESIZE_EDGES.map((position) => (
        <NodeResizeControl
          key={position}
          {...resizeProps}
          position={position}
          variant={ResizeControlVariant.Line}
          className={styles.twinBoxResizeArea}
          // Inline, so it wins over the default line style of React Flow; sized in screen pixels
          style={position === 'left' || position === 'right' ? { width: gripSize, borderWidth: 0 } : { height: gripSize, borderWidth: 0 }}
        />
      ))}
      {RESIZE_CORNERS.map((position) => (
        <NodeResizeControl
          key={position}
          {...resizeProps}
          position={position}
          className={styles.twinBoxResizeArea}
          style={{ width: gripSize * 2, height: gripSize * 2, border: 'none', borderRadius: 0, background: 'transparent' }}
        />
      ))}
      <NodeControls id={data.boxId} data={data.box} revealHide={data.showHide} />
    </div>
  );
};

export const overviewNodeTypes = { [OVERVIEW_NODE]: OverviewNode, [TWIN_BOX]: TwinBoxNode, [TWIN_BOX_CONTROLS]: TwinBoxControlsNode };
