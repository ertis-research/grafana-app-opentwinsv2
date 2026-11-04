import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import { GrafanaTheme2 } from '@grafana/data';
import { Icon, useStyles2 } from '@grafana/ui';
import { Handle, NodeProps, Position, useNodeId, useStore } from 'reactflow';

import { getNodeCardStyles } from 'components/Graph/core/nodeCard.styles';
import {
  ContextNodeData,
  ExistingThingNodeData,
  NewThingNodeData,
  OntologyInstanceNodeData,
  OntologyTemplateNodeData,
  TwinNodeDisplayData,
  TwinNodeKind,
} from './twinForm.types';

export const EXISTING_THING_COLOR = '#3274d9';
export const NEW_THING_COLOR = '#1a7f4b';
export const CONTEXT_COLOR = '#6e5aa8';
const MAX_VISIBLE_ROWS = 6;

/** React Flow needs the target handle mounted to accept connections; while idle it takes no space. */
const IDLE_DROP_TARGET_STYLE: React.CSSProperties = {
  width: 0,
  height: 0,
  minWidth: 0,
  minHeight: 0,
  opacity: 0,
  pointerEvents: 'none',
};

const getFormNodeStyles = (theme: GrafanaTheme2) => ({
  // Relationships are drawn by dragging this grip, shown while the node is hovered or selected,
  // and dropping it anywhere on the target node
  card: css({
    position: 'relative',
    '&:hover > .twin-connect-grip': { opacity: 1 },
  }),
  // `&&` raises the specificity above the default `.react-flow__handle-*` positioning rules.
  // The grip sits inside the top-right corner because the node card clips its overflow.
  connectGrip: css({
    '&&': {
      position: 'absolute',
      top: 6,
      right: 6,
      left: 'auto',
      bottom: 'auto',
      transform: 'none',
      width: 22,
      height: 22,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: '50%',
      background: theme.colors.background.primary,
      border: `1px solid ${theme.colors.border.medium}`,
      color: theme.colors.text.primary,
      boxShadow: theme.shadows.z1,
      cursor: 'crosshair',
      opacity: 0,
      transition: 'opacity 0.15s',
      zIndex: 2,
    },
    // Inverted colors on hover, neutral in both themes
    '&&:hover': {
      background: theme.colors.text.primary,
      borderColor: theme.colors.text.primary,
      color: theme.colors.background.primary,
    },
    // The icon must not swallow the pointer events React Flow listens to on the handle
    '& > *': { pointerEvents: 'none' },
  }),
  connectGripVisible: css({ '&&': { opacity: 1 } }),
  // While a relationship is being dragged, the whole node becomes the drop target
  dropTarget: css({
    '&&': {
      position: 'absolute',
      inset: 0,
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      transform: 'none',
      borderRadius: 0,
      border: 'none',
      background: 'transparent',
      zIndex: 3,
    },
  }),
  // Drop feedback is driven by pointer enter/leave on the whole card, not by the handle: React Flow
  // only flags handles near the position it measured, which made it appear just on the border
  dropHighlight: css({
    '&::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      background: theme.colors.primary.transparent,
      border: `3px dashed ${theme.colors.primary.main}`,
      borderRadius: 'inherit',
      pointerEvents: 'none',
      zIndex: 4,
    },
  }),
  selected: css({ outline: `3px solid ${theme.colors.primary.main}`, outlineOffset: 2 }),
  template: css({
    borderStyle: 'dashed !important',
    borderWidth: '2px !important',
    opacity: 0.75,
    background: `${theme.colors.background.primary} !important`,
  }),
  footer: css({
    display: 'flex',
    justifyContent: 'center',
    gap: theme.spacing(1),
    padding: '4px 8px',
    fontSize: 11,
    color: '#555',
    background: '#f0f0f0',
    borderTop: '1px solid rgba(0,0,0,0.08)',
  }),
  moreRows: css({ fontSize: 11, color: '#777', textAlign: 'center', padding: '2px 0' }),
  kindBubble: css({
    display: 'inline-block',
    marginBottom: 2,
    padding: '0 8px',
    borderRadius: 8,
    background: 'rgba(255,255,255,0.25)',
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  }),
  templateKindBubble: css({ background: 'transparent', border: '1px solid currentColor' }),
});

interface PropertyRow {
  name: string;
  detail: string;
}

/**
 * Shared node body: colored header, a compact property table and an optional footer. The header
 * follows the twin graph view: the `@type`s of the node as a «stereotype» line, plus a bubble
 * telling what the node is in the form (Thing, new Thing, context node...).
 */
const FormNodeCard = (props: {
  color: string;
  /** What the node is in the form (e.g. "Thing", "Context"). */
  kind: string;
  /** `@type`s of the node, shown as «stereotype» like in the twin graph view. */
  types?: string[];
  title: string;
  subtitle?: string;
  rows: PropertyRow[];
  emptyText: string;
  footer?: React.ReactNode;
  selected: boolean;
  isTemplate?: boolean;
  connectable: boolean;
}) => {
  const styles = useStyles2(getNodeCardStyles);
  const formStyles = useStyles2(getFormNodeStyles);
  const nodeId = useNodeId();
  // Only other nodes accept the drop: a node cannot be related to itself
  const isConnecting = useStore((state) => !!state.connectionNodeId && state.connectionNodeId !== nodeId);
  const [isPointerOver, setIsPointerOver] = useState(false);
  const visibleRows = props.rows.slice(0, MAX_VISIBLE_ROWS);
  const types = (props.types ?? []).filter(Boolean);
  const isDropCandidate = props.connectable && isConnecting && isPointerOver;

  return (
    <div
      style={{ ...styles.wrapper, border: `2px solid ${props.color}`, maxWidth: 260 }}
      className={cx(
        formStyles.card,
        props.selected && formStyles.selected,
        props.isTemplate && formStyles.template,
        isDropCandidate && formStyles.dropHighlight
      )}
      onPointerEnter={() => setIsPointerOver(true)}
      onPointerLeave={() => setIsPointerOver(false)}
    >
      {props.connectable && (
        <>
          {/*
            Full-size drop target. It only covers the node while a relationship is being dragged:
            otherwise it would capture the pointer and the node could not be moved. Inline styles
            win over the React Flow handle rules, which re-enable pointer events on handles.
          */}
          <Handle
            type="target"
            position={Position.Top}
            className={formStyles.dropTarget}
            style={isConnecting ? undefined : IDLE_DROP_TARGET_STYLE}
            isConnectable={isConnecting}
            isConnectableStart={false}
          />
          <Handle
            type="source"
            position={Position.Right}
            className={cx('twin-connect-grip', formStyles.connectGrip, props.selected && formStyles.connectGripVisible)}
            title="Drag to another node to relate them"
            isConnectable
          >
            <Icon name="link" size="sm" />
          </Handle>
        </>
      )}
      <div style={{ ...styles.headerBase, backgroundColor: props.isTemplate ? 'transparent' : props.color, color: props.isTemplate ? props.color : 'white' }}>
        <div>
          <span className={cx(formStyles.kindBubble, props.isTemplate && formStyles.templateKindBubble)}>{props.kind}</span>
        </div>
        {types.length > 0 && (
          <div style={styles.stereotype} title={`@type: ${types.join(', ')}`}>
            &laquo;{types.join(', ')}&raquo;
          </div>
        )}
        <div style={styles.title}>{props.title}</div>
        {props.subtitle && <div style={styles.subtitle}>{props.subtitle}</div>}
      </div>
      <div style={styles.propertyList}>
        {visibleRows.map((row, index) => (
          <div
            key={`${row.name}-${index}`}
            style={{ ...styles.propertyRow, borderBottom: index === visibleRows.length - 1 ? 'none' : styles.propertyRow.borderBottom }}
          >
            <div style={styles.propertyColName}>
              <span style={styles.propertyName} title={row.name}>{row.name}</span>
            </div>
            <div style={{ ...styles.propertyColValue, color: '#555' }} title={row.detail}>{row.detail}</div>
          </div>
        ))}
        {props.rows.length > MAX_VISIBLE_ROWS && (
          <div className={formStyles.moreRows}>+{props.rows.length - MAX_VISIBLE_ROWS} more</div>
        )}
        {props.rows.length === 0 && <div style={styles.noProperties}>{props.emptyText}</div>}
      </div>
      {props.footer && <div className={formStyles.footer}>{props.footer}</div>}
    </div>
  );
};

const formatLiteral = (value: unknown): string => (typeof value === 'object' ? JSON.stringify(value) : String(value ?? '-'));

interface AffordanceCountsProps {
  properties: number;
  actions: number;
  events: number;
  links: number;
}

const AffordanceCounts = ({ properties, actions, events, links }: AffordanceCountsProps) => (
  <>
    <span title="Properties">{properties} prop.</span>
    <span title="Actions">{actions} act.</span>
    <span title="Events">{events} evt.</span>
    <span title="Links">{links} lnk.</span>
  </>
);

const ExistingThingFormNode = ({ data, selected }: NodeProps<TwinNodeDisplayData<ExistingThingNodeData>>) => (
  <FormNodeCard
    color={EXISTING_THING_COLOR}
    kind="Thing"
    types={data.typeLabels}
    title={data.label}
    subtitle={data.entityId}
    rows={Object.entries(data.properties).map(([name, schema]) => ({ name, detail: String(schema?.type ?? 'any') }))}
    emptyText="No properties"
    footer={
      <AffordanceCounts
        properties={Object.keys(data.properties).length}
        actions={Object.keys(data.actions).length}
        events={Object.keys(data.events).length}
        // Links added in this form are counted too: they are stored when the twin is created
        links={data.links.length + data.pendingLinks.length}
      />
    }
    selected={selected}
    connectable
  />
);

const NewThingFormNode = ({ data, selected }: NodeProps<TwinNodeDisplayData<NewThingNodeData>>) => (
  <FormNodeCard
    color={NEW_THING_COLOR}
    kind="New Thing"
    types={data.typeLabels}
    title={data.label || 'Untitled Thing'}
    subtitle={data.entityId || 'No ID'}
    rows={data.properties.map((p) => ({ name: p.name || '(unnamed)', detail: p.type }))}
    emptyText="No properties"
    footer={
      <AffordanceCounts
        properties={data.properties.length}
        actions={data.actions.length}
        events={data.events.length}
        links={data.links.length}
      />
    }
    selected={selected}
    connectable
  />
);

const ContextFormNode = ({ data, selected }: NodeProps<TwinNodeDisplayData<ContextNodeData>>) => (
  <FormNodeCard
    color={CONTEXT_COLOR}
    kind="Context"
    types={[data.contextType.trim(), ...(data.typeLabels ?? [])]}
    title={data.label || data.entityId || 'Untitled node'}
    subtitle={data.label ? data.entityId : undefined}
    rows={data.properties.map((p) => ({ name: p.name || '(unnamed)', detail: p.value }))}
    emptyText="No properties"
    selected={selected}
    connectable
  />
);

const OntologyTemplateFormNode = ({ data, selected }: NodeProps<OntologyTemplateNodeData>) => (
  <FormNodeCard
    color={data.color}
    kind="Template"
    types={data.types}
    title={data.label}
    subtitle="Not exported"
    rows={Object.entries(data.properties).map(([name, value]) => ({ name, detail: formatLiteral(value) }))}
    emptyText="No properties"
    selected={selected}
    isTemplate
    connectable={false}
  />
);

const OntologyInstanceFormNode = ({ data, selected }: NodeProps<OntologyInstanceNodeData>) => (
  <FormNodeCard
    color={data.color}
    kind="Instance"
    types={[data.templateLabel]}
    title={data.label || data.entityId || 'Untitled instance'}
    subtitle={data.label ? data.entityId : undefined}
    rows={Object.keys(data.properties).map((name) => ({ name, detail: 'from ontology' }))}
    emptyText="No properties"
    selected={selected}
    connectable
  />
);

/** React Flow node types of the twin form, keyed by `TwinNodeKind` (nodes use their kind as `type`). */
export const twinFormNodeTypes: Record<TwinNodeKind, React.ComponentType<NodeProps<any>>> = {
  [TwinNodeKind.EXISTING_THING]: ExistingThingFormNode,
  [TwinNodeKind.NEW_THING]: NewThingFormNode,
  [TwinNodeKind.CONTEXT]: ContextFormNode,
  [TwinNodeKind.ONTOLOGY_TEMPLATE]: OntologyTemplateFormNode,
  [TwinNodeKind.ONTOLOGY_INSTANCE]: OntologyInstanceFormNode,
};
