import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Combobox,
  ComboboxOption,
  ConfirmModal,
  Field,
  Icon,
  IconButton,
  Input,
  InlineSwitch,
  Modal,
  RadioButtonGroup,
  Spinner,
  Switch,
  TextArea,
  useStyles2,
} from '@grafana/ui';
import { SceneComponentProps } from '@grafana/scenes';

import { TwinFormScene } from './TwinFormScene';
import { TwinFormCanvas } from './TwinFormCanvas';
import { UrnInput } from './UrnInput';
import { HelpHint, TwinFormHelpDrawer } from './TwinFormHelp';
import { ThingPreviewPanel, TwinNodeInspector } from './TwinNodeInspector';
import { getStyles } from './twinForm.styles';
import { HelpTopic, RelationType, TwinFormMode, TwinNodeKind } from './twinForm.types';
import { buildTwinGraph, hasValidIdPrefix, isIdEmpty } from './twinJsonLd';
import { getStyles as getListSplitStyles } from 'pages/listsplitview/listSplit.styles';
import { ontologyService } from 'services/ontologyService';

const MODE_OPTIONS = [
  { label: 'From scratch', value: TwinFormMode.SCRATCH, icon: 'pen' },
  { label: 'From ontology', value: TwinFormMode.ONTOLOGY, icon: 'sitemap' },
];

const RELATION_TYPE_OPTIONS = [
  { label: 'Associative', value: RelationType.ASSOCIATIVE },
  { label: 'Aggregation', value: RelationType.AGGREGATION, description: 'otv2:hasPart' },
  { label: 'Composition', value: RelationType.COMPOSITION, description: 'otv2:hasChild' },
];

const RELATION_NAME_DESCRIPTIONS: Record<RelationType, string> = {
  [RelationType.ASSOCIATIVE]: 'Predicate written in the JSON-LD (e.g. connectedTo, isLocationOf).',
  [RelationType.AGGREGATION]: 'Predefined by the relationship type.',
  [RelationType.COMPOSITION]: 'Predefined by the relationship type.',
};

/** Action waiting for the user to confirm it in the confirmation modal. */
interface PendingConfirmation {
  title: string;
  body: React.ReactNode;
  confirmText: string;
  onConfirm: () => void;
}

const ScratchPalette = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const styles = useStyles2(getStyles);
  const { thingSummaries, thingSearch, isLoadingThings, hasMoreThings, addingThingIds, nodes } = model.useState();
  const onCanvas = useMemo(() => new Set(nodes.map((n) => n.data.entityId)), [nodes]);

  return (
    <>
      <div className={styles.paletteSection}>
        <h6 className={styles.sectionTitle}>
          Add to twin
          <HelpHint
            model={model}
            topic={HelpTopic.BUILDING_BLOCKS}
            text="Existing Things are already registered and shared between twins. New Things are registered when the twin is created. Context nodes only exist in this twin."
          />
        </h6>
        <div className={styles.paletteButtons}>
          <Button size="sm" icon="plus" variant="secondary" onClick={() => model.addNewThing()} tooltip="Define a new Thing with its properties, actions and events">
            New Thing
          </Button>
          <Button size="sm" icon="plus-circle" variant="secondary" onClick={() => model.addContextNode()} tooltip="Add a non-Thing node with literal properties">
            Context node
          </Button>
        </div>
      </div>

      <div className={styles.paletteListSection}>
        <h6 className={styles.sectionTitle}>Existing Things</h6>
        <Input
          prefix={<Icon name="search" />}
          placeholder="Search by ID or title..."
          value={thingSearch}
          onChange={(e) => model.onThingSearchChange(e.currentTarget.value)}
        />
        <div className={styles.scrollList}>
          {thingSummaries.map((thing) => {
            const isOnCanvas = onCanvas.has(thing.id);
            const isAdding = addingThingIds.includes(thing.id);
            return (
              <div key={thing.id} className={styles.listItem} title={thing.id}>
                <div className={styles.listItemText}>
                  <span className={styles.listItemTitle}>{thing.title || thing.id}</span>
                  <span className={styles.listItemSubtitle}>{thing.id}</span>
                </div>
                <IconButton name="info-circle" tooltip="View details" onClick={() => model.previewThing(thing.id)} />
                {isAdding ? (
                  <Spinner inline />
                ) : isOnCanvas ? (
                  <Icon name="check" className={styles.onCanvasIcon} title="Already in the twin" />
                ) : (
                  <IconButton name="plus" tooltip="Add to twin" onClick={() => model.addExistingThing(thing.id)} />
                )}
              </div>
            );
          })}

          {isLoadingThings && (
            <div className={styles.listStatus}>
              <Spinner inline /> Loading Things...
            </div>
          )}
          {!isLoadingThings && thingSummaries.length === 0 && (
            <div className={styles.listStatus}>{thingSearch ? 'No Things match your search.' : 'No Things registered yet.'}</div>
          )}
          {!isLoadingThings && hasMoreThings && thingSummaries.length > 0 && (
            <Button size="sm" variant="secondary" fill="outline" className={styles.loadMore} onClick={model.loadMoreThings}>
              Load more
            </Button>
          )}
        </div>
      </div>
    </>
  );
};

const OntologyPalette = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const styles = useStyles2(getStyles);
  const { ontologyId, isLoadingOntology, ontologyTemplates, templateSearch, showOntologyLayer, nodes } = model.useState();

  const filtered = useMemo(() => {
    const query = templateSearch.trim().toLowerCase();
    return query
      ? ontologyTemplates.filter((t) => t.label.toLowerCase().includes(query) || t.typeId.toLowerCase().includes(query))
      : ontologyTemplates;
  }, [ontologyTemplates, templateSearch]);
  const instanceCount = useMemo(() => {
    const counts = new Map<string, number>();
    nodes.forEach((n) => {
      if (n.data.kind === TwinNodeKind.ONTOLOGY_INSTANCE) {
        counts.set(n.data.templateNodeId, (counts.get(n.data.templateNodeId) ?? 0) + 1);
      }
    });
    return counts;
  }, [nodes]);

  if (!ontologyId) {
    return <div className={styles.paletteHint}>Select an ontology in the toolbar to start instantiating its nodes.</div>;
  }
  if (isLoadingOntology) {
    return (
      <div className={styles.paletteHint}>
        <Spinner inline /> Loading ontology...
      </div>
    );
  }

  return (
    <div className={styles.paletteListSection}>
      <div className={styles.sectionHeaderRow}>
        <h6 className={styles.sectionTitle}>Ontology nodes ({ontologyTemplates.length})</h6>
        <InlineSwitch label="Show ontology" showLabel transparent value={showOntologyLayer} onChange={model.toggleOntologyLayer} />
      </div>
      <Input
        prefix={<Icon name="search" />}
        placeholder="Search ontology nodes..."
        value={templateSearch}
        onChange={(e) => model.onTemplateSearchChange(e.currentTarget.value)}
      />
      <div className={styles.scrollList}>
        {filtered.map((template) => (
          <div key={template.nodeId} className={styles.listItem} title={template.nodeId}>
            <span className={styles.colorDot} style={{ background: template.color }} />
            <div className={styles.listItemText}>
              <span className={styles.listItemTitle}>
                {template.label}
                {instanceCount.get(template.nodeId) ? (
                  <span className={styles.instanceCount}> · {instanceCount.get(template.nodeId)} instance(s)</span>
                ) : null}
              </span>
              <span className={styles.listItemSubtitle}>{template.typeId}</span>
            </div>
            <IconButton name="eye" tooltip="Show on canvas" onClick={() => model.focusTemplate(template.nodeId)} />
            <IconButton name="plus" tooltip="Create instance" onClick={() => model.openInstanceDraft(template.nodeId)} />
          </div>
        ))}
        {filtered.length === 0 && <div className={styles.listStatus}>No ontology nodes match your search.</div>}
      </div>
      <div className={styles.mutedNote}>
        <Icon name="info-circle" /> Existing Things and context nodes are only available when creating a twin from scratch.
      </div>
    </div>
  );
};

const RelationshipModal = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const styles = useStyles2(getStyles);
  const { relationDraft, nodes } = model.useState();
  if (!relationDraft) {
    return null;
  }
  const nameOf = (id: string) => {
    const data = nodes.find((n) => n.id === id)?.data;
    return data ? data.label || data.entityId : id;
  };
  const isEditing = !!relationDraft.editingEdgeId;
  const ontologyOptions = relationDraft.ontologyOptions;
  const isAssociative = relationDraft.relationType === RelationType.ASSOCIATIVE;
  const hasTarget = !!relationDraft.target;
  // A link points to the ID of the target (and of the source too when it is mirrored)
  const idOf = (id: string) => nodes.find((n) => n.id === id)?.data.entityId.trim();
  const isLinkIncomplete =
    relationDraft.isLink && (!idOf(relationDraft.target) || (relationDraft.isBidirectional && !idOf(relationDraft.source)));
  const canConfirm = hasTarget && !!relationDraft.predicate.trim() && !isLinkIncomplete;
  const targetOptions: Array<ComboboxOption<string>> = relationDraft.canChooseTarget
    ? model.getRelationTargetCandidates(relationDraft.source).map((n) => ({
        label: n.data.label || n.data.entityId || 'Untitled node',
        value: n.id,
        description: n.data.label ? n.data.entityId : undefined,
      }))
    : [];

  return (
    <Modal title={isEditing ? 'Edit relationship' : 'New relationship'} isOpen onDismiss={model.cancelRelationDraft}>
      <div className={styles.modalForm}>
        <div className={styles.relationEnds}>
          <strong>{nameOf(relationDraft.source)}</strong>
          <Icon name={relationDraft.isBidirectional ? 'exchange-alt' : 'arrow-right'} />
          <strong>{hasTarget ? nameOf(relationDraft.target) : '…'}</strong>
        </div>

        {relationDraft.canChooseTarget && (
          <Field label="Target node" description="Node the relationship points to.">
            <Combobox
              placeholder={targetOptions.length ? 'Select a node...' : 'No other nodes available'}
              disabled={targetOptions.length === 0}
              options={targetOptions}
              value={relationDraft.target || null}
              onChange={(option) => option && model.setRelationTarget(option.value)}
            />
          </Field>
        )}

        {/* The ontology predicates depend on the target, so they are listed once it is picked */}
        {ontologyOptions && !hasTarget ? null : ontologyOptions ? (
          ontologyOptions.length > 0 ? (
            <Field label="Relationship" description="Only the relationships defined by the ontology between these nodes are allowed.">
              <Combobox
                options={ontologyOptions.map((o) => ({ label: o.name, value: o.predicate, description: o.predicate }))}
                value={relationDraft.predicate}
                onChange={(option) => model.updateRelationDraft({ predicate: option.value })}
              />
            </Field>
          ) : (
            <Alert severity="warning" title="No relationship available">
              The ontology does not define any relationship from {nameOf(relationDraft.source)} to {nameOf(relationDraft.target)}.
            </Alert>
          )
        ) : (
          <>
            <Field label="Relationship type">
              <RadioButtonGroup
                options={RELATION_TYPE_OPTIONS}
                value={relationDraft.relationType}
                onChange={(relationType) => model.updateRelationDraft({ relationType })}
                fullWidth
              />
            </Field>
            <Field label="Relationship name" description={RELATION_NAME_DESCRIPTIONS[relationDraft.relationType]}>
              <Input
                placeholder="e.g. connectedTo"
                value={relationDraft.predicate}
                disabled={!isAssociative}
                autoFocus={isAssociative}
                onChange={(e) => model.updateRelationDraft({ predicate: e.currentTarget.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canConfirm) {
                    model.confirmRelationDraft();
                  }
                }}
              />
            </Field>
            <Field label="Bidirectional" description="Only associative relationships can be bidirectional. Both nodes reference each other in the JSON-LD.">
              <Switch
                value={relationDraft.isBidirectional}
                disabled={!isAssociative}
                onChange={(e) => model.updateRelationDraft({ isBidirectional: e.currentTarget.checked })}
              />
            </Field>
            {hasTarget && <LinkOption model={model} />}
          </>
        )}
      </div>
      <Modal.ButtonRow>
        <Button variant="secondary" fill="outline" onClick={model.cancelRelationDraft}>
          Cancel
        </Button>
        <Button onClick={model.confirmRelationDraft} disabled={!canConfirm}>
          {isEditing ? 'Save changes' : 'Create relationship'}
        </Button>
      </Modal.ButtonRow>
    </Modal>
  );
};

const InstanceModal = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const styles = useStyles2(getStyles);
  const { instanceDraft, ontologyTemplates, nodes } = model.useState();
  if (!instanceDraft) {
    return null;
  }
  const template = ontologyTemplates.find((t) => t.nodeId === instanceDraft.templateNodeId);
  const entityId = instanceDraft.entityId.trim();
  const isDuplicated = !!entityId && nodes.some((n) => n.data.entityId === entityId);
  const idError = isDuplicated
    ? 'This ID is already used in the twin.'
    : hasValidIdPrefix(entityId)
      ? undefined
      : 'The ID must start with "urn:".';

  return (
    <Modal title={`New instance of ${template?.label ?? 'ontology node'}`} isOpen onDismiss={model.cancelInstanceDraft}>
      <div className={styles.modalForm}>
        <Field
          label="Instance ID"
          description="Identifier of the new Thing. It must not be registered yet."
          invalid={!!idError}
          error={idError}
        >
          <UrnInput autoFocus placeholder="dev:ops:pump-1" value={instanceDraft.entityId} onChange={(entityId) => model.updateInstanceDraft({ entityId })} />
        </Field>
        <Field label="Title" description="Optional. The ID is used when empty.">
          <Input value={instanceDraft.label} onChange={(e) => model.updateInstanceDraft({ label: e.currentTarget.value })} />
        </Field>
        {template && (
          <div className={styles.mutedText}>
            Type: <code>{template.typeId}</code>
          </div>
        )}
      </div>
      <Modal.ButtonRow>
        <Button variant="secondary" fill="outline" onClick={model.cancelInstanceDraft}>
          Cancel
        </Button>
        <Button onClick={model.confirmInstanceDraft} disabled={!entityId || !!idError}>
          Create instance
        </Button>
      </Modal.ButtonRow>
    </Modal>
  );
};

/**
 * "Save as WoT link" option of the relationship modal. Links are real domain relationships stored
 * in the Things, unlike plain relationships, which only belong to this twin.
 */
const LinkOption = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const styles = useStyles2(getStyles);
  const { relationDraft, nodes } = model.useState();
  if (!relationDraft) {
    return null;
  }
  const source = nodes.find((n) => n.id === relationDraft.source);
  const target = nodes.find((n) => n.id === relationDraft.target);
  const canBeLink = model.canRelateAsLink(relationDraft.source, relationDraft.target);
  // The link stores the target ID (and the source ID too when it is mirrored)
  const missingIds = !target?.data.entityId.trim() || (relationDraft.isBidirectional && !source?.data.entityId.trim());
  const sharedThings = [source, relationDraft.isBidirectional ? target : undefined].filter(
    (n): n is NonNullable<typeof n> => n?.data.kind === TwinNodeKind.EXISTING_THING
  );
  const description = !canBeLink
    ? 'Only relationships between two Things can be stored as WoT links.'
    : missingIds
      ? 'Set the ID of the Things first: the link points to it.'
      : 'Stores the relationship in the Thing Description as a real domain link' +
        (relationDraft.isBidirectional ? ', in both Things.' : '.');

  return (
    <>
      <Field
        label={
          <span>
            Save as WoT link
            <HelpHint
              model={model}
              text="A WoT link is a real domain relationship stored in the Thing itself, so it appears in every twin that contains both Things. A plain relationship only exists in this twin."
            />
          </span>
        }
        description={description}
      >
        <Switch
          value={relationDraft.isLink && canBeLink}
          disabled={!canBeLink || missingIds}
          onChange={(e) => model.updateRelationDraft({ isLink: e.currentTarget.checked })}
        />
      </Field>
      {relationDraft.isLink && canBeLink && sharedThings.length > 0 && (
        <div className={styles.mutedNote}>
          <Icon name="exclamation-triangle" />
          <span>
            {sharedThings.map((n) => n.data.label || n.data.entityId).join(' and ')}{' '}
            {sharedThings.length > 1 ? 'are registered Things' : 'is a registered Thing'} shared with other twins. The
            link will be added when the twin is created.
          </span>
        </div>
      )}
    </>
  );
};

const ThingImportModal = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const styles = useStyles2(getStyles);
  const { thingImport } = model.useState();
  if (!thingImport) {
    return null;
  }

  return (
    <Modal title="Import Thing Description" isOpen onDismiss={model.cancelThingImport}>
      <div className={styles.modalForm}>
        <div className={styles.mutedText}>
          Paste a WoT Thing Description (JSON). It replaces the current definition of this new Thing, which can still be
          edited afterwards and is registered when the twin is created. Fields the form does not edit (forms, security,
          schemas...) are kept as they are.
        </div>
        <Field invalid={!!thingImport.error} error={thingImport.error} className={styles.compactField}>
          <TextArea
            autoFocus
            rows={16}
            className={styles.codeTextArea}
            placeholder={'{\n  "@context": "https://www.w3.org/2019/wot/td/v1",\n  "id": "urn:dev:ops:lamp-1",\n  "title": "Lamp",\n  "properties": { ... }\n}'}
            value={thingImport.text}
            onChange={(e) => model.updateThingImport(e.currentTarget.value)}
          />
        </Field>
      </div>
      <Modal.ButtonRow>
        <Button variant="secondary" fill="outline" onClick={model.cancelThingImport}>
          Cancel
        </Button>
        <Button onClick={model.confirmThingImport} disabled={!thingImport.text.trim()}>
          Apply
        </Button>
      </Modal.ButtonRow>
    </Modal>
  );
};

const JsonLdDrawer = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const listStyles = useStyles2(getListSplitStyles);
  const { nodes, edges, mode } = model.useState();
  const [copied, setCopied] = useState(false);
  const content = useMemo(() => JSON.stringify(buildTwinGraph(mode, nodes, edges), null, 2), [mode, nodes, edges]);

  const copy = () => {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className={listStyles.jsonLdPanel}>
      <div className={listStyles.jsonLdPanelHeader}>
        <div className={listStyles.graphTitle}>JSON-LD preview</div>
        <div className={listStyles.graphActions}>
          <Button variant="secondary" size="sm" icon={copied ? 'check' : 'copy'} onClick={copy}>
            {copied ? 'Copied!' : 'Copy'}
          </Button>
          <IconButton name="times" onClick={model.toggleJsonLd} tooltip="Close JSON-LD" />
        </div>
      </div>
      <pre className={listStyles.jsonLdPre}>{content}</pre>
    </div>
  );
};

export const TwinFormRenderer = ({ model }: SceneComponentProps<TwinFormScene>) => {
  const styles = useStyles2(getStyles);
  const listStyles = useStyles2(getListSplitStyles);
  const state = model.useState();
  const { mode, twinId, ontologyId, nodes, selectedNodeId, thingPreview, isSaving, isJsonLdOpen, isLoadingOntology } = state;

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const draftNodes = nodes.filter((n) => n.data.kind !== TwinNodeKind.ONTOLOGY_TEMPLATE);

  const loadOntologyOptions = useCallback(async (search: string): Promise<Array<ComboboxOption<string>>> => {
    const response = await ontologyService.getOntologies({ page: 1, pageSize: 50, search: search || undefined });
    return response.items.map((item: { id: string }) => ({ label: item.id, value: item.id }));
  }, []);

  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const isGraphEmpty = draftNodes.length === 0;

  // While the twin is being created the draft must not change: `inert` blocks clicks, dragging and
  // keyboard focus in the canvas and the sidebar at once (an overlay alone would still let a
  // focused field be typed into)
  useEffect(() => {
    bodyRef.current?.toggleAttribute('inert', isSaving);
  }, [isSaving]);
  const hasTwinId = !isIdEmpty(twinId);
  const hasDraft = draftNodes.length > 0 || hasTwinId;

  const changeMode = (nextMode: TwinFormMode) => {
    if (draftNodes.length === 0) {
      model.setMode(nextMode);
      return;
    }
    setPendingConfirmation({
      title: 'Switch creation mode',
      body: 'Switching the creation mode clears the canvas. All nodes and relationships will be removed.',
      confirmText: 'Switch mode',
      onConfirm: () => model.setMode(nextMode),
    });
  };

  const changeOntology = (nextOntologyId?: string) => {
    if (nextOntologyId === ontologyId) {
      return;
    }
    if (draftNodes.length === 0) {
      model.selectOntology(nextOntologyId);
      return;
    }
    setPendingConfirmation({
      title: 'Change ontology',
      body: 'Changing the ontology removes the current instances and their relationships.',
      confirmText: 'Change ontology',
      onConfirm: () => model.selectOntology(nextOntologyId),
    });
  };

  /** Registered Things are shared between twins, so adding links to them is confirmed first. */
  const createTwin = () => {
    const updates = model.getPendingThingLinkUpdates();
    if (updates.length === 0) {
      model.saveTwin();
      return;
    }
    setPendingConfirmation({
      title: 'Update shared Things',
      body: (
        <div className={styles.modalForm}>
          <span>
            These Things are shared with other twins and will be updated. The links are added to their Thing Descriptions,
            and the relationships will appear in every twin that contains both Things.
          </span>
          <ul className={styles.readOnlyList}>
            {updates.flatMap((update) =>
              update.links.map((link) => (
                <li key={`${update.thingId}|${link.rel}|${link.href}`}>
                  <span className={styles.entryName}>{update.label}</span>
                  <span className={styles.entryDetail} title={`${link.rel ?? ''} → ${link.href}`}>
                    {link.rel || 'link'} → {link.href}
                  </span>
                </li>
              ))
            )}
          </ul>
        </div>
      ),
      confirmText: 'Update Things and create twin',
      onConfirm: model.saveTwin,
    });
  };

  const confirmClear = () =>
    setPendingConfirmation({
      title: 'Clear twin',
      body: 'This removes the Twin ID and every node and relationship you added. This cannot be undone.',
      confirmText: 'Clear all',
      onConfirm: model.clearDraft,
    });

  return (
    <div className={styles.pageWrapper}>
      {/* Same header component and styles as the Twins list, so both pages line up */}
      <div className={`${listStyles.graphHeader} ${styles.toolbar}`}>
        <div className={styles.toolbarGroup}>
          <span className={listStyles.graphTitle}>New twin</span>
          <UrnInput
            className={styles.twinIdInput}
            placeholder="Twin ID, e.g. dev:ops:my-twin"
            value={twinId}
            onChange={model.onTwinIdChange}
            aria-label="Twin ID"
            disabled={isSaving}
          />
          <span className={styles.modeSelector}>
            <RadioButtonGroup options={MODE_OPTIONS} value={mode} onChange={changeMode} disabled={isSaving} />
            <HelpHint
              model={model}
              topic={HelpTopic.MODES}
              text="From scratch: combine existing Things, new Things and context nodes freely. From ontology: create instances of the classes of an ontology, following its rules."
            />
          </span>
          {mode === TwinFormMode.ONTOLOGY && (
            <div className={styles.ontologySelect}>
              <Combobox
                placeholder="Select an ontology"
                options={loadOntologyOptions}
                value={ontologyId ?? null}
                isClearable
                disabled={isSaving}
                loading={isLoadingOntology}
                onChange={(option) => changeOntology(option?.value)}
              />
            </div>
          )}
        </div>
        <div className={listStyles.graphActions}>
          <Button variant="secondary" fill="outline" icon="question-circle" onClick={() => model.openHelp()}>
            Help
          </Button>
          <Button variant="destructive" fill="outline" icon="trash-alt" onClick={confirmClear} disabled={!hasDraft || isSaving}>
            Clear all
          </Button>
          <Button
            variant={isJsonLdOpen ? 'primary' : 'secondary'}
            fill={isJsonLdOpen ? 'solid' : 'outline'}
            icon="brackets-curly"
            onClick={model.toggleJsonLd}
          >
            {isJsonLdOpen ? 'Hide JSON-LD' : 'View JSON-LD'}
          </Button>
          <Button
            icon={isSaving ? 'spinner' : 'save'}
            onClick={createTwin}
            disabled={isSaving || isGraphEmpty || !hasTwinId}
            tooltip={
              !hasTwinId
                ? 'Enter the Twin ID first'
                : isGraphEmpty
                  ? mode === TwinFormMode.ONTOLOGY
                    ? 'Create at least one ontology instance first'
                    : 'Add at least one node to the twin first'
                  : undefined
            }
          >
            {isSaving ? 'Creating...' : 'Create twin'}
          </Button>
        </div>
      </div>

      <div ref={bodyRef} className={styles.body} aria-busy={isSaving}>
        {isSaving && (
          <div className={styles.savingOverlay}>
            <Spinner size={32} />
            <span>Creating twin...</span>
          </div>
        )}
        <div className={styles.canvasColumn}>
          <TwinFormCanvas model={model} />

          {isLoadingOntology && (
            <div className={styles.canvasOverlay}>
              <Spinner size={32} />
              <span>Loading ontology</span>
            </div>
          )}

          {draftNodes.length === 0 && !isLoadingOntology && (
            <div className={styles.canvasHint}>
              {mode === TwinFormMode.SCRATCH
                ? 'Add existing Things from the sidebar, or right-click the canvas to create a new Thing or a context node. To relate two nodes, drag the link grip of a node onto another one, or use "Add relationship" in the node menu.'
                : ontologyId
                  ? 'Create instances from the sidebar or by right-clicking an ontology node. Drag the link grip of an instance onto another one, or use "Add relationship" in its menu.'
                  : 'Select an ontology to instantiate.'}
              <button type="button" className={styles.canvasHintLink} onClick={() => model.openHelp(HelpTopic.STEP_BY_STEP)}>
                New here? Learn how twins work
              </button>
            </div>
          )}

          {isJsonLdOpen && <JsonLdDrawer model={model} />}
        </div>

        <div className={styles.sidebar}>
          {selectedNode ? (
            <TwinNodeInspector key={selectedNode.id} model={model} node={selectedNode} />
          ) : thingPreview ? (
            <ThingPreviewPanel key={thingPreview.thingId} model={model} preview={thingPreview} />
          ) : mode === TwinFormMode.SCRATCH ? (
            <ScratchPalette model={model} />
          ) : (
            <OntologyPalette model={model} />
          )}
        </div>
      </div>

      <RelationshipModal model={model} />
      <InstanceModal model={model} />
      <ThingImportModal model={model} />
      <TwinFormHelpDrawer model={model} />
      <ConfirmModal
        isOpen={!!pendingConfirmation}
        title={pendingConfirmation?.title ?? ''}
        body={pendingConfirmation?.body}
        confirmText={pendingConfirmation?.confirmText ?? 'Confirm'}
        onConfirm={() => {
          pendingConfirmation?.onConfirm();
          setPendingConfirmation(null);
        }}
        onDismiss={() => setPendingConfirmation(null)}
      />
    </div>
  );
};
