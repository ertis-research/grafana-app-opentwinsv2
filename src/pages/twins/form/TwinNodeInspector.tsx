import React, { useState } from 'react';
import { Alert, Badge, Button, Checkbox, Spinner, Combobox, ComboboxOption, Field, Icon, IconButton, Input, TextArea, useStyles2 } from '@grafana/ui';

import { ThingPreview, TwinFormScene } from './TwinFormScene';
import { getStyles } from './twinForm.styles';
import { hasValidIdPrefix } from './twinJsonLd';
import { UrnInput } from './UrnInput';
import { HelpHint } from './TwinFormHelp';
import {
  ContextNodeData,
  ContextPropertyDefinition,
  ContextValueType,
  DATA_SCHEMA_TYPES,
  DataSchemaType,
  ExistingThingNodeData,
  HelpTopic,
  NewThingNodeData,
  OntologyInstanceNodeData,
  OntologyTemplateNodeData,
  ThingActionDefinition,
  ThingEventDefinition,
  ThingLinkDefinition,
  ThingPropertyDefinition,
  TwinFlowNode,
  TwinNodeData,
  TwinNodeKind,
} from './twinForm.types';

const KIND_LABELS: Record<TwinNodeKind, string> = {
  [TwinNodeKind.EXISTING_THING]: 'Existing Thing',
  [TwinNodeKind.NEW_THING]: 'New Thing',
  [TwinNodeKind.CONTEXT]: 'Context node',
  [TwinNodeKind.ONTOLOGY_TEMPLATE]: 'Ontology node',
  [TwinNodeKind.ONTOLOGY_INSTANCE]: 'Ontology instance',
};

const NO_TYPE = 'none';
const schemaTypeOptions: Array<ComboboxOption<string>> = DATA_SCHEMA_TYPES.map((type) => ({ label: type, value: type }));
const optionalSchemaTypeOptions: Array<ComboboxOption<string>> = [{ label: 'None', value: NO_TYPE }, ...schemaTypeOptions];
const contextValueTypeOptions: Array<ComboboxOption<ContextValueType>> = [
  { label: 'Text', value: 'string' },
  { label: 'Number', value: 'number' },
  { label: 'Boolean', value: 'boolean' },
];

const toOptionalType = (value: string): DataSchemaType | undefined => (value === NO_TYPE ? undefined : (value as DataSchemaType));
const replaceAt = <T,>(items: T[], index: number, patch: Partial<T>): T[] =>
  items.map((item, i) => (i === index ? { ...item, ...patch } : item));
const removeAt = <T,>(items: T[], index: number): T[] => items.filter((_, i) => i !== index);

interface InspectorProps<T extends TwinNodeData> {
  model: TwinFormScene;
  nodeId: string;
  data: T;
}

/** Applies a partial update to the data of the inspected node. */
const usePatch = <T extends TwinNodeData>(model: TwinFormScene, nodeId: string) => (patch: Partial<T>) =>
  model.updateNodeData(nodeId, (data) => ({ ...data, ...patch }) as TwinNodeData);

const ReadOnlyEntries = ({ entries, emptyText }: { entries: Array<{ name: string; detail?: string }>; emptyText: string }) => {
  const styles = useStyles2(getStyles);
  if (entries.length === 0) {
    return <div className={styles.mutedText}>{emptyText}</div>;
  }
  return (
    <ul className={styles.readOnlyList}>
      {entries.map((entry) => (
        <li key={entry.name}>
          <span className={styles.entryName}>{entry.name}</span>
          {entry.detail && <span className={styles.entryDetail}>{entry.detail}</span>}
        </li>
      ))}
    </ul>
  );
};

/**
 * Collapsible block of the inspector. Sections are stacked and the inspector scrolls as a whole,
 * so no section gets squeezed out of view on short or narrow screens (as tabs with a fixed
 * height did).
 */
const InspectorSection = (props: {
  title: string;
  count?: number;
  /** Sections start collapsed so the inspector opens compact; the preview opens them all. */
  defaultOpen?: boolean;
  addLabel?: string;
  onAdd?: () => void;
  /** Optional help icon shown next to the title. */
  hint?: React.ReactNode;
  children: React.ReactNode;
}) => {
  const styles = useStyles2(getStyles);
  const [isOpen, setIsOpen] = useState(props.defaultOpen ?? false);

  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <button type="button" className={styles.sectionToggle} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          <Icon name={isOpen ? 'angle-down' : 'angle-right'} />
          <span>{props.title}</span>
          {props.count !== undefined && <span className={styles.sectionCount}>{props.count}</span>}
        </button>
        {props.hint}
        {props.onAdd && (
          <IconButton
            name="plus"
            tooltip={props.addLabel ?? 'Add'}
            onClick={() => {
              setIsOpen(true);
              props.onAdd?.();
            }}
          />
        )}
      </div>
      {isOpen && <div className={styles.sectionBody}>{props.children}</div>}
    </section>
  );
};

/** Entry of an editable list: a one-line summary that expands into its editor, one field per row. */
const EditableItem = (props: {
  name: string;
  detail?: string;
  isExpanded: boolean;
  onToggle: () => void;
  onRemove: () => void;
  removeLabel: string;
  children: React.ReactNode;
}) => {
  const styles = useStyles2(getStyles);

  return (
    <div className={styles.itemCard}>
      <div className={styles.itemSummary}>
        <button type="button" className={styles.itemToggle} aria-expanded={props.isExpanded} onClick={props.onToggle}>
          <Icon name={props.isExpanded ? 'angle-down' : 'angle-right'} />
          <span className={styles.entryName}>{props.name.trim() || '(unnamed)'}</span>
          {props.detail && (
            <span className={styles.entryDetail} title={props.detail}>
              {props.detail}
            </span>
          )}
        </button>
        <IconButton name="trash-alt" size="sm" tooltip={props.removeLabel} onClick={props.onRemove} />
      </div>
      {props.isExpanded && <div className={styles.itemEditor}>{props.children}</div>}
    </div>
  );
};

/** Keeps a single list entry expanded at a time, identified by `<list>-<index>`. */
const useExpandedItem = () => {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  return {
    isExpanded: (key: string) => expandedKey === key,
    toggle: (key: string) => setExpandedKey((current) => (current === key ? null : key)),
    expand: (key: string) => setExpandedKey(key),
    // Indexes shift when an entry is removed, so nothing stays expanded
    collapse: () => setExpandedKey(null),
  };
};

/**
 * `@type` of a node of a twin built from scratch: other nodes of the twin can act as its types.
 * They can also be set from the node menu on the canvas.
 */
const NodeTypesSection = ({ model, nodeId }: { model: TwinFormScene; nodeId: string }) => {
  const styles = useStyles2(getStyles);
  // Subscribes to the scene state so the section follows changes made on the canvas
  model.useState();
  const typeNodes = model.getTypeNodes(nodeId);
  const assigned = new Set(typeNodes.map((n) => n.id));
  const candidateOptions: Array<ComboboxOption<string>> = model
    .getTypeCandidates(nodeId)
    .filter((n) => !assigned.has(n.id))
    .map((n) => ({ label: n.data.label || n.data.entityId, value: n.id, description: n.data.entityId }));

  return (
    <InspectorSection
      title="Types"
      count={typeNodes.length}
      hint={
        <HelpHint
          model={model}
          topic={HelpTopic.BUILDING_BLOCKS}
          text="Says what kind of element this node is by pointing to another node of the twin, e.g. Alice «Person». Shown as «Type» in the node header."
        />
      }
    >
      {typeNodes.length > 0 ? (
        <ul className={styles.readOnlyList}>
          {typeNodes.map((typeNode) => (
            <li key={typeNode.id}>
              <span className={styles.entryName}>{typeNode.data.label || typeNode.data.entityId}</span>
              <span className={styles.entryDetail} title={typeNode.data.entityId}>
                {typeNode.data.entityId}
              </span>
              <IconButton name="times" size="sm" tooltip="Remove type" onClick={() => model.toggleNodeType(nodeId, typeNode.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.mutedText}>Use another node of the twin as the type (@type) of this node.</div>
      )}
      <Combobox
        placeholder={candidateOptions.length ? 'Add a node of the twin as type...' : 'No other nodes available'}
        disabled={candidateOptions.length === 0}
        options={candidateOptions}
        value={null}
        onChange={(option) => option && model.toggleNodeType(nodeId, option.value)}
      />
    </InspectorSection>
  );
};

/** ID, title and description of a registered Thing. */
export const RegisteredThingSummary = ({ data }: { data: ExistingThingNodeData }) => {
  const styles = useStyles2(getStyles);
  return (
    <div className={styles.infoGrid}>
      <span>ID</span>
      <code>{data.entityId}</code>
      <span>Title</span>
      <span>{data.label}</span>
      {data.description && (
        <>
          <span>Description</span>
          <span>{data.description}</span>
        </>
      )}
    </div>
  );
};

/**
 * Read-only affordances and links of a registered Thing. Shared by the inspector and the preview
 * shown before adding the Thing, so both describe it the same way.
 */
export const RegisteredThingSections = (props: {
  data: ExistingThingNodeData;
  defaultOpen?: boolean;
  /** Extra control rendered next to each link (e.g. to add the linked Thing to the canvas). */
  renderLinkAction?: (href: string) => React.ReactNode;
  linksFooter?: React.ReactNode;
}) => {
  const styles = useStyles2(getStyles);
  const { data, defaultOpen } = props;
  const properties = Object.entries(data.properties).map(([name, schema]) => ({
    name,
    detail: [schema?.type, schema?.readOnly ? 'read-only' : undefined].filter(Boolean).join(' · '),
  }));
  const actions = Object.keys(data.actions).map((name) => ({ name }));
  const events = Object.keys(data.events).map((name) => ({ name }));

  return (
    <>
      <InspectorSection title="Properties" count={properties.length} defaultOpen={defaultOpen}>
        <ReadOnlyEntries entries={properties} emptyText="This Thing has no properties." />
      </InspectorSection>
      <InspectorSection title="Actions" count={actions.length} defaultOpen={defaultOpen}>
        <ReadOnlyEntries entries={actions} emptyText="This Thing has no actions." />
      </InspectorSection>
      <InspectorSection title="Events" count={events.length} defaultOpen={defaultOpen}>
        <ReadOnlyEntries entries={events} emptyText="This Thing has no events." />
      </InspectorSection>
      <InspectorSection title="Links" count={data.links.length} defaultOpen={defaultOpen}>
        {data.links.length === 0 && <div className={styles.mutedText}>No links declared.</div>}
        <ul className={styles.readOnlyList}>
          {data.links.map((link, index) => (
            <li key={`${link.href}-${index}`}>
              <span className={styles.entryName}>{link.rel || 'link'}</span>
              <span className={styles.entryDetail} title={link.href}>
                {link.href}
              </span>
              {props.renderLinkAction?.(link.href)}
            </li>
          ))}
        </ul>
        {props.linksFooter}
      </InspectorSection>
    </>
  );
};

const ExistingThingInspector = ({ model, nodeId, data }: InspectorProps<ExistingThingNodeData>) => {
  const styles = useStyles2(getStyles);
  const addableLinks = model.getAddableLinks(nodeId);
  const addableHrefs = new Set(addableLinks.map((l) => l.href));

  return (
    <>
      <RegisteredThingSummary data={data} />
      <div className={styles.mutedText}>Registered Things are read-only here. Edit them from the Things section.</div>

      <NodeTypesSection model={model} nodeId={nodeId} />
      <RegisteredThingSections
        data={data}
        renderLinkAction={(href) =>
          addableHrefs.has(href) && (
            <IconButton name="plus" size="sm" tooltip="Add to canvas" onClick={() => model.addRelatedThings(nodeId, [href])} />
          )
        }
        linksFooter={
          addableLinks.length > 1 && (
            <Button size="sm" variant="secondary" icon="sitemap" fill="outline" onClick={() => model.addRelatedThings(nodeId)}>
              Add all linked Things ({addableLinks.length})
            </Button>
          )
        }
      />

      {data.pendingLinks.length > 0 && (
        <InspectorSection title="Links to add" count={data.pendingLinks.length} defaultOpen>
          <div className={styles.mutedNote}>
            <Icon name="exclamation-triangle" />
            <span>This Thing is shared with other twins. These links are added to it when the twin is created.</span>
          </div>
          <ul className={styles.readOnlyList}>
            {data.pendingLinks.map((link) => (
              <li key={`${link.rel}|${link.href}`}>
                <span className={styles.entryName}>{link.rel || 'link'}</span>
                <span className={styles.entryDetail} title={link.href}>
                  {link.href}
                </span>
                <IconButton name="times" size="sm" tooltip="Do not add this link" onClick={() => model.removeLink(nodeId, link)} />
              </li>
            ))}
          </ul>
        </InspectorSection>
      )}
    </>
  );
};

const NewThingInspector = ({ model, nodeId, data }: InspectorProps<NewThingNodeData>) => {
  const styles = useStyles2(getStyles);
  const patch = usePatch<NewThingNodeData>(model, nodeId);
  const items = useExpandedItem();
  const { nodes } = model.useState();
  const linkTargetsListId = `twin-link-targets-${nodeId}`;
  const linkTargets = nodes
    .filter((n) => n.id !== nodeId && n.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE && n.data.entityId.trim())
    .map((n) => n.data.entityId.trim());

  const remove = (update: Partial<NewThingNodeData>) => {
    items.collapse();
    patch(update);
  };

  return (
    <>
      <Button size="sm" variant="secondary" fill="outline" icon="import" onClick={() => model.openThingImport(nodeId)}>
        Fill from Thing Description
      </Button>
      <Field
        label="Thing ID"
        description="Unique URN of the Thing."
        invalid={!hasValidIdPrefix(data.entityId)}
        error={hasValidIdPrefix(data.entityId) ? undefined : 'The ID must start with "urn:".'}
        className={styles.compactField}
      >
        <UrnInput placeholder="dev:ops:tank-1" value={data.entityId} onChange={(entityId) => patch({ entityId })} />
      </Field>
      <Field label="Title" className={styles.compactField}>
        <Input value={data.label} onChange={(e) => patch({ label: e.currentTarget.value })} />
      </Field>
      <Field label="Description" className={styles.compactField}>
        <TextArea rows={2} value={data.description} onChange={(e) => patch({ description: e.currentTarget.value })} />
      </Field>

      <NodeTypesSection model={model} nodeId={nodeId} />

      <InspectorSection
        title="Properties"
        count={data.properties.length}
        addLabel="Add property"
        onAdd={() => {
          patch({ properties: [...data.properties, { name: '', type: 'string', readOnly: false }] });
          items.expand(`properties-${data.properties.length}`);
        }}
      >
        {data.properties.length === 0 && <div className={styles.mutedText}>No properties yet.</div>}
        {data.properties.map((property, index) => {
          const update = (change: Partial<ThingPropertyDefinition>) => patch({ properties: replaceAt(data.properties, index, change) });
          return (
            <EditableItem
              key={index}
              name={property.name}
              detail={[property.type, property.readOnly ? 'read-only' : undefined].filter(Boolean).join(' · ')}
              isExpanded={items.isExpanded(`properties-${index}`)}
              onToggle={() => items.toggle(`properties-${index}`)}
              onRemove={() => remove({ properties: removeAt(data.properties, index) })}
              removeLabel="Remove property"
            >
              <Field label="Name" className={styles.compactField}>
                <Input autoFocus value={property.name} onChange={(e) => update({ name: e.currentTarget.value })} />
              </Field>
              <Field label="Type" className={styles.compactField}>
                <Combobox options={schemaTypeOptions} value={property.type} onChange={(option) => update({ type: option.value as DataSchemaType })} />
              </Field>
              <Checkbox label="Read-only" value={property.readOnly} onChange={(e) => update({ readOnly: e.currentTarget.checked })} />
              <Field label="Description" className={styles.compactField}>
                <Input placeholder="Optional" value={property.description ?? ''} onChange={(e) => update({ description: e.currentTarget.value })} />
              </Field>
            </EditableItem>
          );
        })}
      </InspectorSection>

      <InspectorSection
        title="Actions"
        count={data.actions.length}
        addLabel="Add action"
        onAdd={() => {
          patch({ actions: [...data.actions, { name: '' }] });
          items.expand(`actions-${data.actions.length}`);
        }}
      >
        {data.actions.length === 0 && <div className={styles.mutedText}>No actions yet.</div>}
        {data.actions.map((action, index) => {
          const update = (change: Partial<ThingActionDefinition>) => patch({ actions: replaceAt(data.actions, index, change) });
          const signature = action.inputType || action.outputType ? `${action.inputType ?? '-'} → ${action.outputType ?? '-'}` : undefined;
          return (
            <EditableItem
              key={index}
              name={action.name}
              detail={signature}
              isExpanded={items.isExpanded(`actions-${index}`)}
              onToggle={() => items.toggle(`actions-${index}`)}
              onRemove={() => remove({ actions: removeAt(data.actions, index) })}
              removeLabel="Remove action"
            >
              <Field label="Name" className={styles.compactField}>
                <Input autoFocus value={action.name} onChange={(e) => update({ name: e.currentTarget.value })} />
              </Field>
              <Field label="Input type" className={styles.compactField}>
                <Combobox options={optionalSchemaTypeOptions} value={action.inputType ?? NO_TYPE} onChange={(option) => update({ inputType: toOptionalType(option.value) })} />
              </Field>
              <Field label="Output type" className={styles.compactField}>
                <Combobox options={optionalSchemaTypeOptions} value={action.outputType ?? NO_TYPE} onChange={(option) => update({ outputType: toOptionalType(option.value) })} />
              </Field>
              <Field label="Description" className={styles.compactField}>
                <Input placeholder="Optional" value={action.description ?? ''} onChange={(e) => update({ description: e.currentTarget.value })} />
              </Field>
            </EditableItem>
          );
        })}
      </InspectorSection>

      <InspectorSection
        title="Events"
        count={data.events.length}
        addLabel="Add event"
        onAdd={() => {
          patch({ events: [...data.events, { name: '' }] });
          items.expand(`events-${data.events.length}`);
        }}
      >
        {data.events.length === 0 && <div className={styles.mutedText}>No events yet.</div>}
        {data.events.map((event, index) => {
          const update = (change: Partial<ThingEventDefinition>) => patch({ events: replaceAt(data.events, index, change) });
          return (
            <EditableItem
              key={index}
              name={event.name}
              detail={event.dataType}
              isExpanded={items.isExpanded(`events-${index}`)}
              onToggle={() => items.toggle(`events-${index}`)}
              onRemove={() => remove({ events: removeAt(data.events, index) })}
              removeLabel="Remove event"
            >
              <Field label="Name" className={styles.compactField}>
                <Input autoFocus value={event.name} onChange={(e) => update({ name: e.currentTarget.value })} />
              </Field>
              <Field label="Data type" className={styles.compactField}>
                <Combobox options={optionalSchemaTypeOptions} value={event.dataType ?? NO_TYPE} onChange={(option) => update({ dataType: toOptionalType(option.value) })} />
              </Field>
              <Field label="Description" className={styles.compactField}>
                <Input placeholder="Optional" value={event.description ?? ''} onChange={(e) => update({ description: e.currentTarget.value })} />
              </Field>
            </EditableItem>
          );
        })}
      </InspectorSection>

      <InspectorSection
        title="Links"
        count={data.links.length}
        addLabel="Add link"
        onAdd={() => {
          patch({ links: [...data.links, { href: '', rel: '' }] });
          items.expand(`links-${data.links.length}`);
        }}
      >
        <div className={styles.mutedText}>Links pointing to the ID of another node of the twin are also drawn on the canvas.</div>
        {data.links.map((link, index) => {
          const update = (change: Partial<ThingLinkDefinition>) => patch({ links: replaceAt(data.links, index, change) });
          return (
            <EditableItem
              key={index}
              name={link.rel || 'link'}
              detail={link.href || 'No target'}
              isExpanded={items.isExpanded(`links-${index}`)}
              onToggle={() => items.toggle(`links-${index}`)}
              onRemove={() => remove({ links: removeAt(data.links, index) })}
              removeLabel="Remove link"
            >
              <Field label="Target (href)" className={styles.compactField}>
                <Input autoFocus placeholder="e.g. urn:dev:ops:pump-1" list={linkTargetsListId} value={link.href} onChange={(e) => update({ href: e.currentTarget.value })} />
              </Field>
              <Field label="Relation (rel)" className={styles.compactField}>
                <Input placeholder="e.g. controls" value={link.rel} onChange={(e) => update({ rel: e.currentTarget.value })} />
              </Field>
            </EditableItem>
          );
        })}
        {/* Suggests the IDs of the other nodes of the twin while still accepting any URI */}
        <datalist id={linkTargetsListId}>
          {linkTargets.map((entityId) => (
            <option key={entityId} value={entityId} />
          ))}
        </datalist>
      </InspectorSection>

    </>
  );
};

const ContextNodeInspector = ({ model, nodeId, data }: InspectorProps<ContextNodeData>) => {
  const styles = useStyles2(getStyles);
  const patch = usePatch<ContextNodeData>(model, nodeId);
  const items = useExpandedItem();

  return (
    <>
      <div className={styles.mutedText}>
        Contextual nodes are not Things: they describe the context of the twin (e.g. a room or a process) with literal properties.
      </div>
      <Field label="Node ID" className={styles.compactField}>
        <Input placeholder="urn:ctx:room-101" value={data.entityId} onChange={(e) => patch({ entityId: e.currentTarget.value })} />
      </Field>
      <Field label="Name" description="Optional. Exported as title." className={styles.compactField}>
        <Input value={data.label} onChange={(e) => patch({ label: e.currentTarget.value })} />
      </Field>
      <Field label="Custom type" description="Optional free-text @type (e.g. Room). Nodes of the twin can be added as types below." className={styles.compactField}>
        <Input value={data.contextType} onChange={(e) => patch({ contextType: e.currentTarget.value })} />
      </Field>

      <NodeTypesSection model={model} nodeId={nodeId} />

      <InspectorSection
        title="Properties"
        count={data.properties.length}
        addLabel="Add property"
        onAdd={() => {
          patch({ properties: [...data.properties, { name: '', value: '', valueType: 'string' }] });
          items.expand(`properties-${data.properties.length}`);
        }}
      >
        {data.properties.length === 0 && <div className={styles.mutedText}>No properties yet.</div>}
        {data.properties.map((property, index) => {
          const update = (change: Partial<ContextPropertyDefinition>) => patch({ properties: replaceAt(data.properties, index, change) });
          return (
            <EditableItem
              key={index}
              name={property.name}
              detail={property.value}
              isExpanded={items.isExpanded(`properties-${index}`)}
              onToggle={() => items.toggle(`properties-${index}`)}
              onRemove={() => {
                items.collapse();
                patch({ properties: removeAt(data.properties, index) });
              }}
              removeLabel="Remove property"
            >
              <Field label="Name" className={styles.compactField}>
                <Input autoFocus value={property.name} onChange={(e) => update({ name: e.currentTarget.value })} />
              </Field>
              <Field label="Value" className={styles.compactField}>
                <Input value={property.value} onChange={(e) => update({ value: e.currentTarget.value })} />
              </Field>
              <Field label="Value type" className={styles.compactField}>
                <Combobox options={contextValueTypeOptions} value={property.valueType} onChange={(option) => update({ valueType: option.value })} />
              </Field>
            </EditableItem>
          );
        })}
      </InspectorSection>

    </>
  );
};

const OntologyTemplateInspector = ({ model, nodeId, data }: InspectorProps<OntologyTemplateNodeData>) => {
  const styles = useStyles2(getStyles);
  const relations = model.getTemplateRelations(nodeId);
  const hasInstances = model.hasInstances(nodeId);

  return (
    <>
      <div className={styles.infoGrid}>
        <span>IRI</span>
        <code>{data.entityId}</code>
        <span>Instance type</span>
        <code>{data.typeId}</code>
        {data.types.length > 0 && (
          <>
            <span>Types</span>
            <span>{data.types.join(', ')}</span>
          </>
        )}
      </div>
      <div className={styles.mutedText}>Ontology nodes are templates: they are shown for reference and are not exported.</div>

      <h6 className={styles.inspectorSectionTitle}>Properties</h6>
      <ReadOnlyEntries
        entries={Object.entries(data.properties).map(([name, value]) => ({ name, detail: typeof value === 'object' ? JSON.stringify(value) : String(value) }))}
        emptyText="No properties defined."
      />

      <h6 className={styles.inspectorSectionTitle}>Relationships</h6>
      <ReadOnlyEntries
        entries={relations.map((r) => ({ name: r.predicate, detail: `→ ${r.targetLabel}` }))}
        emptyText="No outgoing relationships defined."
      />

      <div className={styles.inspectorActions}>
        <Button icon="plus" onClick={() => model.openInstanceDraft(nodeId)}>
          Create instance
        </Button>
        <Button variant="secondary" fill="outline" icon="eye-slash" disabled={hasInstances} onClick={() => model.hideTemplate(nodeId)} tooltip={hasInstances ? 'Remove its instances first' : undefined}>
          Hide
        </Button>
      </div>
    </>
  );
};

const OntologyInstanceInspector = ({ model, nodeId, data }: InspectorProps<OntologyInstanceNodeData>) => {
  const styles = useStyles2(getStyles);
  const patch = usePatch<OntologyInstanceNodeData>(model, nodeId);
  const relations = model.getTemplateRelations(data.templateNodeId);

  return (
    <>
      <Field
        label="Instance ID"
        description="Must not be registered as a Thing yet."
        invalid={!hasValidIdPrefix(data.entityId)}
        error={hasValidIdPrefix(data.entityId) ? undefined : 'The ID must start with "urn:".'}
        className={styles.compactField}
      >
        <UrnInput placeholder="dev:ops:pump-1" value={data.entityId} onChange={(entityId) => patch({ entityId })} />
      </Field>
      <Field label="Title" description="Optional. The ID is used when empty." className={styles.compactField}>
        <Input value={data.label} onChange={(e) => patch({ label: e.currentTarget.value })} />
      </Field>
      <div className={styles.infoGrid}>
        <span>Ontology node</span>
        <span>{data.templateLabel}</span>
        <span>@type</span>
        <code>{data.typeId}</code>
      </div>

      <h6 className={styles.inspectorSectionTitle}>Properties</h6>
      <div className={styles.mutedText}>Defined by the ontology and assigned when the twin is created.</div>
      <ReadOnlyEntries entries={Object.keys(data.properties).map((name) => ({ name }))} emptyText="No properties defined." />

      <h6 className={styles.inspectorSectionTitle}>Allowed relationships</h6>
      <ReadOnlyEntries
        entries={relations.map((r) => ({ name: r.predicate, detail: `→ ${r.targetLabel}` }))}
        emptyText="The ontology defines no outgoing relationships for this node."
      />
    </>
  );
};

/** Side panel showing (and, for nodes defined in the form, editing) the selected node. */
/**
 * Sidebar preview of a registered Thing before it is added to the twin. Laid out like the inspector
 * of an existing Thing, so it looks the same before and after adding it.
 */
export const ThingPreviewPanel = ({ model, preview }: { model: TwinFormScene; preview: ThingPreview }) => {
  const styles = useStyles2(getStyles);
  const { nodes, addingThingIds } = model.useState();
  const isOnCanvas = nodes.some((n) => n.data.entityId === preview.thingId);
  const isAdding = addingThingIds.includes(preview.thingId);

  return (
    <div className={styles.inspector}>
      <div className={styles.panelHeader}>
        <div className={styles.panelHeaderTitle}>
          <Badge text="Registered Thing" color="blue" />
          <span title={preview.thingId}>{preview.data?.label || preview.thingId}</span>
        </div>
        <IconButton name="times" tooltip="Close" onClick={model.closeThingPreview} />
      </div>

      <div className={styles.inspectorBody}>
        {preview.isLoading && (
          <div className={styles.listStatus}>
            <Spinner inline /> Loading Thing Description...
          </div>
        )}
        {preview.error && (
          <Alert severity="error" title="Could not load the Thing">
            {preview.error}
          </Alert>
        )}
        {preview.data && (
          <>
            <RegisteredThingSummary data={preview.data} />
            <RegisteredThingSections data={preview.data} />
          </>
        )}
      </div>

      <div className={styles.inspectorFooter}>
        <Button
          icon={isAdding ? 'spinner' : 'plus'}
          size="sm"
          onClick={model.addPreviewedThing}
          disabled={!preview.data || isOnCanvas || isAdding}
          tooltip={isOnCanvas ? 'This Thing is already in the twin' : undefined}
        >
          {isOnCanvas ? 'Already in the twin' : 'Add to twin'}
        </Button>
      </div>
    </div>
  );
};

export const TwinNodeInspector = ({ model, node }: { model: TwinFormScene; node: TwinFlowNode }) => {
  const styles = useStyles2(getStyles);
  const data = node.data;
  const isTemplate = data.kind === TwinNodeKind.ONTOLOGY_TEMPLATE;

  const renderBody = () => {
    switch (data.kind) {
      case TwinNodeKind.EXISTING_THING:
        return <ExistingThingInspector model={model} nodeId={node.id} data={data} />;
      case TwinNodeKind.NEW_THING:
        return <NewThingInspector model={model} nodeId={node.id} data={data} />;
      case TwinNodeKind.CONTEXT:
        return <ContextNodeInspector model={model} nodeId={node.id} data={data} />;
      case TwinNodeKind.ONTOLOGY_TEMPLATE:
        return <OntologyTemplateInspector model={model} nodeId={node.id} data={data} />;
      case TwinNodeKind.ONTOLOGY_INSTANCE:
        return <OntologyInstanceInspector model={model} nodeId={node.id} data={data} />;
    }
  };

  return (
    <div className={styles.inspector}>
      <div className={styles.panelHeader}>
        <div className={styles.panelHeaderTitle}>
          <Badge text={KIND_LABELS[data.kind]} color={isTemplate ? 'purple' : data.kind === TwinNodeKind.NEW_THING ? 'green' : 'blue'} />
          <span title={data.label || data.entityId}>{data.label || data.entityId || 'Untitled'}</span>
        </div>
        <IconButton name="times" tooltip="Close" onClick={() => model.selectNode(undefined)} />
      </div>

      <div className={styles.inspectorBody}>{renderBody()}</div>

      {!isTemplate && (
        <div className={styles.inspectorFooter}>
          <Button variant="secondary" icon="link" size="sm" onClick={() => model.openRelationFrom(node.id)}>
            Add relationship
          </Button>
          <Button variant="destructive" fill="outline" icon="trash-alt" size="sm" onClick={() => model.removeNode(node.id)}>
            Remove from twin
          </Button>
        </div>
      )}
    </div>
  );
};
