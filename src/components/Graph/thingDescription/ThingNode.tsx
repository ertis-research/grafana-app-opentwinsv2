import { Icon, Spinner, useStyles2 } from "@grafana/ui";
import React, { createContext, useContext } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { getNodeCardStyles } from "../core/nodeCard.styles";

export interface ThingNodeData {
  label: string;
  /** Identifier used to fetch and open the Thing: its `id`, or the link `href` while it is not loaded. */
  thingId: string;
  /** Key of the Thing inside the graph, shared by every link that references it. */
  thingKey: string;
  description?: string;
  /** `@type`s of the Thing, shown as «stereotype». */
  types: string[];
  properties: Record<string, any>;
  actions: Record<string, any>;
  state?: Record<string, { value: any; lastUpdate: string }>;
  /** The Thing whose page is open. */
  isRoot: boolean;
  /** Whether its Thing Description has been fetched and is drawn in full. */
  isExpanded: boolean;
}

/** What the Thing nodes can ask the graph to do, plus the status of the Things being fetched. */
export interface ThingGraphActions {
  expandThing: (thingKey: string, thingId: string) => void;
  collapseThing: (thingKey: string) => void;
  /** Opens the page of another Thing. Not provided where navigation makes no sense. */
  openThing?: (thingId: string) => void;
  loadingThings: ReadonlySet<string>;
  thingErrors: Readonly<Record<string, string>>;
  /** Subscribes the root Thing to an event of another Thing. Only provided while the graph is editable. */
  subscribeToEvent?: (ownerThingId: string, eventName: string) => void;
}

export const ThingGraphActionsContext = createContext<ThingGraphActions>({
  expandThing: () => {},
  collapseThing: () => {},
  loadingThings: new Set(),
  thingErrors: {},
});

interface AffordanceRow {
  name: string;
  detail: string;
  value: string;
  tooltip?: string;
  isMuted: boolean;
}

export const formatDate = (isoString: string) => {
  try {
    return new Date(isoString).toLocaleString();
  } catch (e) {
    return isoString;
  }
};

const formatValue = (value: any) => (typeof value === 'object' ? JSON.stringify(value) : String(value));

const AffordanceSection = ({ title, rows }: { title: string; rows: AffordanceRow[] }) => {
  const styles = useStyles2(getNodeCardStyles);
  return (
    <>
      <div className={styles.sectionLabel}>{title}</div>
      {rows.map((row, idx) => (
        <div key={row.name} style={{ ...styles.propertyRow, borderBottom: idx === rows.length - 1 ? 'none' : styles.propertyRow.borderBottom }}>
          <div style={styles.propertyColName}>
            <span style={styles.propertyName} title={row.name}>{row.name}</span>
            <span style={styles.propertyType}>{row.detail}</span>
          </div>
          <div
            style={{ ...styles.propertyColValue, color: row.isMuted ? '#999' : '#2b2b2b', cursor: row.tooltip ? 'help' : 'default' }}
            title={row.tooltip}
          >
            {row.value}
          </div>
        </div>
      ))}
    </>
  );
};

export const ThingNode: React.FC<NodeProps<ThingNodeData>> = ({ data }) => {
  const styles = useStyles2(getNodeCardStyles);
  const { expandThing, collapseThing, openThing, loadingThings, thingErrors } = useContext(ThingGraphActionsContext);
  const isLoading = loadingThings.has(data.thingKey);
  const loadError = thingErrors[data.thingKey];

  const propertyRows: AffordanceRow[] = Object.entries(data.properties).map(([name, definition]) => {
    const propertyState = data.state?.[name];
    const hasValue = propertyState?.value !== undefined && propertyState?.value !== null;
    return {
      name,
      detail: definition?.type || 'any',
      value: hasValue ? formatValue(propertyState!.value) : '-',
      tooltip: propertyState?.lastUpdate ? `Last update: ${formatDate(propertyState.lastUpdate)}` : undefined,
      isMuted: !hasValue,
    };
  });

  const actionRows: AffordanceRow[] = Object.entries(data.actions).map(([name, definition]) => ({
    name,
    detail: definition?.input ? `input: ${definition.input.type || 'any'}` : 'no input',
    value: definition?.output ? `→ ${definition.output.type || 'any'}` : '',
    tooltip: definition?.description,
    isMuted: true,
  }));

  const headerStyle = data.isRoot ? styles.thingHeader : styles.externalThingHeader;
  const borderClass = data.isRoot ? styles.thingBorder : styles.externalThingBorder;

  return (
    <div className={styles.nodeRoot}>
      <div
        style={{ ...styles.wrapper, maxWidth: 280, borderStyle: data.isExpanded ? undefined : 'dashed' }}
        className={borderClass}
      >
        <Handle type="target" position={Position.Left} className={styles.handle} />

        <div style={{ ...styles.headerBase, ...headerStyle, borderBottom: data.isExpanded ? styles.headerBase.borderBottom : 'none' }}>
          <div>
            <span className={styles.kindBubble}>Thing</span>
          </div>
          {data.types.length > 0 && (
            <div style={styles.stereotype} title={`@type: ${data.types.join(', ')}`}>&laquo;{data.types.join(', ')}&raquo;</div>
          )}
          <div style={styles.title} title={data.description}>{data.label}</div>
          {data.thingId !== data.label && <div style={styles.subtitle}>{data.thingId}</div>}
        </div>

        {data.isExpanded && (
          <div style={styles.propertyList}>
            {propertyRows.length > 0 && <AffordanceSection title="Properties" rows={propertyRows} />}
            {actionRows.length > 0 && <AffordanceSection title="Actions" rows={actionRows} />}
            {propertyRows.length === 0 && actionRows.length === 0 && <div style={styles.noProperties}>No properties or actions</div>}
          </div>
        )}

        {loadError && (
          <div style={{ ...styles.noProperties, color: '#d93232' }} title={loadError}>
            <Icon name="exclamation-triangle" size="sm" /> Could not load this Thing
          </div>
        )}

        <Handle type="source" position={Position.Right} className={styles.handle} />
      </div>

      {!data.isRoot && (
        <div className={`nodrag nopan ${styles.nodeActions}`}>
          {data.isExpanded ? (
            <button className={styles.actionButton} title="Collapse this Thing" onClick={(e) => { e.stopPropagation(); collapseThing(data.thingKey); }}>
              −
            </button>
          ) : (
            <button
              className={styles.actionButton}
              title="Expand: load this Thing and its links"
              disabled={isLoading}
              onClick={(e) => { e.stopPropagation(); expandThing(data.thingKey, data.thingId); }}
            >
              {isLoading ? <Spinner inline size="xs" /> : '+'}
            </button>
          )}
          {openThing && (
            <button className={styles.actionButton} title="Open the overview of this Thing" onClick={(e) => { e.stopPropagation(); openThing(data.thingId); }}>
              <Icon name="external-link-alt" size="sm" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
