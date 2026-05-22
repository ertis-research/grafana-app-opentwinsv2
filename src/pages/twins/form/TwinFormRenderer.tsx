import React, { useCallback, useRef, useState } from 'react';
import ReactFlow, { Background, Controls, ReactFlowInstance, Node as FlowNode, Edge as FlowEdge } from 'reactflow';
import { Button, Alert, Spinner, Input, useStyles2, IconButton, Menu, Modal, Field, Switch, RadioButtonGroup } from '@grafana/ui';
//@ts-ignore
import 'reactflow/dist/style.css';

import { RelationType, TwinFormScene } from './TwinFormScene';
import { getStyles } from './twinForm.styles';
import { nodeTypes } from 'components/Graph/nodes/nodeTypes';

interface Props {
  model: TwinFormScene;
}

export const TwinFormRenderer = ({ model }: Props) => {
  const styles = useStyles2(getStyles);
  const state = model.useState();

  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ visible: boolean; x: number; y: number; type: 'node' | 'pane' | 'edge'; elementId?: string; isAuto?: boolean; isBidirectional?: boolean; }>({
    visible: false, x: 0, y: 0, type: 'pane'
  });

  const availableThings = state.things.filter(
    (thing) => !state.nodes.some((node) => node.data.thingId === thing.id)
  );

  // 2. Comprobamos si el Thing seleccionado actualmente ya está en el canvas
  const isSelectedThingOnCanvas = state.selectedThing
    ? state.nodes.some((node) => node.data.thingId === state.selectedThing!.id)
    : false;

  // Handlers for Context Menu
  const onNodeContextMenu = useCallback((event: React.MouseEvent, node: FlowNode) => {
    event.preventDefault();
    setMenu({ visible: true, x: event.clientX, y: event.clientY, type: 'node', elementId: node.id });
  }, []);

  // NEW: Edge Right-Click Handler
  const onEdgeContextMenu = useCallback((event: React.MouseEvent, edge: FlowEdge) => {
    event.preventDefault();
    setMenu({ visible: true, x: event.clientX, y: event.clientY, type: 'edge', elementId: edge.id, isAuto: edge.data?.isAuto, isBidirectional: edge.data?.isBidirectional });
  }, []);

  const onPaneContextMenu = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    setMenu({ visible: true, x: event.clientX, y: event.clientY, type: 'pane' });
  }, []);

  const closeMenu = useCallback(() => {
    setMenu((prev) => ({ ...prev, visible: false }));
  }, []);

  const handleViewNodeDetails = () => {
    if (menu.elementId) {
      model.selectNodeDetails(menu.elementId);
      closeMenu();
    }
  };

  // Action: Add Node at mouse position
  const handleAddNodeHere = () => {
    if (rfInstance && reactFlowWrapper.current) {
      const bounds = reactFlowWrapper.current.getBoundingClientRect();
      // Translate screen pixels to React Flow canvas coordinates
      const position = rfInstance.project({
        x: menu.x - bounds.left,
        y: menu.y - bounds.top,
      });
      model.addDraftNodeToCanvas(position);
    } else {
      model.addDraftNodeToCanvas();
    }
    closeMenu();
  };

  // Action: Delete Node
  const handleDeleteNode = () => {
    if (menu.elementId) {
      model.removeNode(menu.elementId);
      closeMenu();
    }
  };

  const handleSwapDirection = () => {
    if (menu.elementId) {
      model.swapEdgeDirection(menu.elementId);
      closeMenu();
    }
  };

  const handleDeleteEdge = () => {
    if (menu.elementId) {
      model.deleteEdge(menu.elementId);
      closeMenu();
    }
  };

  const handleEditEdgeLabel = () => {
    if (menu.elementId) {
      model.openEditEdgeModal(menu.elementId);
      closeMenu();
    }
  };

  const handleToggleEdge = () => {
    if (menu.elementId) {
      model.toggleEdgeStatus(menu.elementId);
      closeMenu();
    }
  };

  // Action: Add all related available things directly from the node
  const handleAddAllRelated = () => {
    if (menu.elementId) {
      const node = state.nodes.find(n => n.id === menu.elementId);
      if (node && node.data.thingId) {
        model.addAllRelatedThings(node.data.thingId);
      }
      closeMenu();
    }
  };

  return (
    <div className={styles.pageWrapper} onClick={closeMenu}>

      {/* NUEVO: Top Header */}
      <div className={styles.topHeader}>
        <div className={styles.headerLeft}>
          <h5 style={{ margin: 0, whiteSpace: 'nowrap' }}>Twin ID</h5>
          <div style={{ width: '300px' }}>
            <Input
              placeholder="e.g. urn:dev:ops:my-twin"
              value={state.twinId}
              onChange={(e) => model.onTwinIdChange(e.currentTarget.value)}
              required
            />
          </div>
        </div>
        <div className={styles.headerRight}>
          <Button
            variant="secondary"
            onClick={model.openPreview}
            icon="brackets-curly"
            disabled={state.nodes.length === 0}
          >
            View JSON-LD
          </Button>
          <Button
            variant="primary"
            onClick={model.saveTwin}
            disabled={state.isSaving || state.nodes.length === 0 || !state.twinId.trim()}
            icon={state.isSaving ? 'fa fa-spinner' : 'save'}
          >
            {state.isSaving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </div>

      {/* El Container clásico ahora flexiona debajo del Header */}
      <div className={styles.container}>



        {/* Left Column: ReactFlow Editor */}
        <div className={styles.editorColumn} ref={reactFlowWrapper}>
          <ReactFlow
            nodes={state.nodes}
            edges={state.edges}
            nodeTypes={nodeTypes}
            onNodesChange={model.onNodesChange}
            onEdgesChange={model.onEdgesChange}
            onConnect={model.onConnect}
            onConnectStart={model.onConnectStart}
            onInit={setRfInstance} // Save the instance for coordinate projection
            onNodeContextMenu={onNodeContextMenu} // Node Right-Click
            onEdgeContextMenu={onEdgeContextMenu} // Edge Right-Click
            onPaneContextMenu={onPaneContextMenu} // Background Right-Click
            onPaneClick={closeMenu}
            fitView
          >
            <Background color="#ccc" gap={16} />
            <Controls />
          </ReactFlow>

          {/* --- Custom Context Menu overlay --- */}
          {menu.visible && (
            <div style={{ position: 'fixed', top: menu.y, left: menu.x, zIndex: 1000, boxShadow: '0 4px 8px rgba(0,0,0,0.2)' }}>
              <Menu>
                {menu.type === 'node' && (
                  <>
                    <Menu.Item label="View Details" icon="info-circle" onClick={handleViewNodeDetails} />
                    <Menu.Item label="Add All Related Things" icon="sitemap" onClick={handleAddAllRelated} />
                    <Menu.Item label="Delete Thing" icon="trash-alt" onClick={handleDeleteNode} destructive />
                  </>
                )}
                {menu.type === 'edge' && (
                  <>
                    <Menu.Item
                      label="Enable/Disable relationship"
                      icon="exchange-alt"
                      onClick={handleToggleEdge}
                    />
                    {!menu.isBidirectional && (
                    <Menu.Item 
                      label="Reverse direction" 
                      icon="arrow" 
                      onClick={handleSwapDirection} 
                    />
                  )}
                    {!menu.isAuto && (
                      <>
                        <Menu.Item
                          label="Edit relationship"
                          icon="pen"
                          onClick={handleEditEdgeLabel}
                        />
                        <Menu.Item
                          label="Delete relationship"
                          icon="trash-alt"
                          onClick={handleDeleteEdge}
                          destructive
                        />
                      </>
                    )}
                  </>
                )}
                {menu.type === 'pane' && (
                  <Menu.Item label="Create thing" icon="plus" onClick={handleAddNodeHere} />
                )}
              </Menu>
            </div>
          )}
        </div>

        {/* Right Wrapper: Includes Floating Panel and Sidebar */}
        <div className={styles.sidebarWrapper}>

          {/* Floating Details Panel (Appears conditionally on the left of the sidebar) */}
          {state.selectedThing && (
            <div className={styles.floatingDetailsPanel}>
              <div className={styles.panelHeader}>
                <h4>Thing Details</h4>
                <IconButton
                  name="times"
                  tooltip="Close details"
                  onClick={() => model.selectThing(undefined)}
                />
              </div>

              <div className={styles.detailSection}>
                <strong>ID</strong>
                {state.selectedThing.id}
              </div>

              <div className={styles.detailSection}>
                <strong>Title</strong>
                {state.selectedThing.title || 'N/A'}
              </div>

              <div className={styles.detailSection}>
                <strong>Description</strong>
                {state.selectedThing.description || 'No description available.'}
              </div>

              {/* Properties List */}
              <div className={styles.detailSection}>
                <strong>Properties</strong>
                {state.selectedThing.properties && Object.keys(state.selectedThing.properties).length > 0 ? (
                  <ul style={{ paddingLeft: '20px', margin: '4px 0 0 0' }}>
                    {Object.entries(state.selectedThing.properties).map(([key, prop]: [string, any]) => (
                      <li key={key}>
                        {key} <span style={{ color: '#888', fontSize: '12px' }}>{prop.type ? `(${prop.type})` : ''}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div style={{ color: '#888' }}>No properties available.</div>
                )}
              </div>

              {/* Links / Relationships */}
              <div className={styles.detailSection}>
                <strong>Relationships (Links)</strong>
                {(() => {
                  const checkIsAddable = (href: string) => {
                    const hrefKey = href.split('/').pop();
                    const isOnCanvas = state.nodes.some(
                      n => n.data.thingId === href || n.data.thingId === hrefKey
                    );
                    return { canAdd: !isOnCanvas };
                  };

                  // Count how many links are actually addable
                  let addableLinksCount = 0;
                  if (state.selectedThing.links) {
                    state.selectedThing.links.forEach((link: any) => {
                      if (link.href && checkIsAddable(link.href).canAdd) { addableLinksCount++; }
                    });
                  }

                  return (
                    <>
                      {state.selectedThing.links && state.selectedThing.links.length > 0 ? (
                        <ul style={{ paddingLeft: '0', margin: '8px 0 0 0', listStyleType: 'none' }}>
                          {state.selectedThing.links.map((link: any, idx: number) => {
                            const { canAdd } = checkIsAddable(link.href || '');
                            return (
                              <li key={idx} style={{ marginBottom: '8px' }}>
                                <div style={{ fontWeight: 500 }}>{link.rel || 'link'}</div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                  <span style={{ wordBreak: 'break-all', color: '#888' }}>
                                    {link.href}
                                  </span>
                                  {canAdd && (
                                    <IconButton
                                      name="plus"
                                      tooltip="Add related Thing to canvas"
                                      size="sm"
                                      variant="secondary"
                                      onClick={() => model.addRelatedThing(link.href)}
                                    />
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <div style={{ color: '#888', marginTop: '4px' }}>No relationships defined.</div>
                      )}

                      {/* Bulk Add Button (Only visible if there is at least 1 addable relation) */}
                      {addableLinksCount > 0 && (
                        <div style={{ marginTop: '16px' }}>
                          <Button
                            variant="secondary"
                            icon="sitemap"
                            size="sm"
                            fill="outline"
                            fullWidth
                            onClick={() => model.addAllRelatedThings(state.selectedThing!.id)}
                          >
                            Add available related Things ({addableLinksCount})
                          </Button>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Pushes the button to the bottom if content is short */}
              <div style={{ flexGrow: 1 }} />

              {!isSelectedThingOnCanvas && (
                <Button
                  variant="primary"
                  onClick={model.addSelectedThingToTwin}
                  icon="plus"
                >
                  Add to Canvas
                </Button>
              )}
            </div>
          )}

          {/* Right Column: Persistent Sidebar */}
          <div className={styles.sidebarColumn}>

            <div className={styles.sidebarHeader}>
              <h4 style={{ margin: 0 }}>Available things</h4>
            </div>

            {state.error && (
              <Alert title="Error" severity="error" onRemove={model.clearError}>
                {state.error}
              </Alert>
            )}

            {/* Search Bar */}
            <div className={styles.searchContainer}>
              <Input
                prefix={<IconButton name="search" tooltip="Search Things" />}
                placeholder="Search by ID or title..."
                value={state.searchQuery}
                onChange={(e) => model.onSearchChange(e.currentTarget.value)}
              />
            </div>

            <div className={styles.thingsListContainer}>
              <div className={styles.thingsList}>
                {/* NUEVO: Lista de Things moderna y compacta en lugar de usar <Card> */}
                {availableThings.map((thing) => (
                  <div
                    key={thing.id}
                    className={`${styles.compactThingItem} ${state.selectedThing?.id === thing.id ? styles.compactThingItemSelected : ''}`}
                    onClick={() => model.selectThing(thing)}
                  >
                    <div className={styles.thingTitle} title={thing.title || thing.id}>
                      {thing.title || 'Untitled Thing'}
                    </div>
                    <div className={styles.thingId} title={thing.id}>
                      {thing.id}
                    </div>
                  </div>
                ))}

                {/* Empty state & Loading state handles se mantienen igual */}
                {availableThings.length === 0 && !state.isLoadingThings && (
                  <p style={{ textAlign: 'center', color: '#888', padding: '0 10px', fontSize: '12px' }}>
                    {state.things.length > 0
                      ? 'All matched Things are already on the canvas.'
                      : 'No Things found matching your search.'}
                  </p>
                )}

                {state.isLoadingThings && state.things.length === 0 && (
                  <Spinner style={{ alignSelf: 'center', marginTop: '20px' }} />
                )}

                {state.things.length > 0 && state.hasMoreThings && (
                  <div className={styles.loadMoreContainer}>
                    <Button
                      variant="secondary"
                      fill="outline"
                      size="sm" // Botón más pequeño para seguir siendo compacto
                      onClick={model.loadMoreThings}
                      disabled={state.isLoadingThings}
                    >
                      {state.isLoadingThings ? 'Loading...' : 'Load More'}
                    </Button>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
        {/* Preview Modal */}
        {state.isPreviewOpen && (
          <Modal
            title="Twin Definition Preview (JSON-LD)"
            isOpen={true}
            onDismiss={model.closePreview}
            onClickBackdrop={model.closePreview}
          >
            {/* Reusing the codeBlock style from your sidebar for consistent syntax display */}
            <pre className={styles.codeBlock} style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              {state.previewContent}
            </pre>
            <Modal.ButtonRow>
              <Button variant="secondary" onClick={model.closePreview} fill="outline">
                Close
              </Button>
            </Modal.ButtonRow>
          </Modal>
        )}
        {/* Modal to Force/Edit Label and Type on Edge */}
      {state.isEdgeModalOpen && (() => {
        const isEditing = !!state.editingEdgeId;
        const isAssoc = state.pendingRelationType === RelationType.ASSOCIATIVE;

        // Opciones del RadioGroup
        const relationOptions = [
          { label: 'Associative', value: RelationType.ASSOCIATIVE },
          { label: 'Aggregation', value: RelationType.AGGREGATION, description: 'otv2:hasPart' },
          { label: 'Composition', value: RelationType.COMPOSITION, description: 'otv2:hasChild' },
        ];

        return (
          <Modal 
            title={isEditing ? "Edit Relationship" : "New Relationship"} 
            isOpen={true} 
            onDismiss={model.closeEdgeModal} 
            onClickBackdrop={model.closeEdgeModal}
          >
            <div className={styles.modalForm}>
              
              {/* Selector de Tipo */}
              <Field label="Relationship Type">
                <RadioButtonGroup 
                  options={relationOptions} 
                  value={state.pendingRelationType} 
                  onChange={(val) => model.onRelationTypeChange(val || RelationType.ASSOCIATIVE)} 
                  fullWidth
                />
              </Field>

              {/* Input para el Label */}
              <Field 
                label="Relationship Name (Label)" 
                description={!isAssoc ? "Predefined by the selected relationship type." : "Enter a custom ontology label."}
              >
                <Input
                  placeholder="e.g. contains, connectedTo, isLocationOf..."
                  value={state.pendingEdgeLabel}
                  onChange={(e) => model.onPendingEdgeLabelChange(e.currentTarget.value)}
                  disabled={!isAssoc}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && state.pendingEdgeLabel.trim()) {
                      model.confirmEdgeAction();
                    }
                  }}
                  autoFocus={isAssoc}
                />
              </Field>

              {/* Switch de Bidireccionalidad */}
              <Field 
                label="Bidirectional" 
                description="Creates an arrow at both ends and mirrors the relationship in the JSON-LD."
              >
                <Switch 
                  value={state.pendingIsBidirectional} 
                  onChange={(e) => model.onBidirectionalChange(e.currentTarget.checked)}
                  disabled={!isAssoc} // Agregación y Composición solo pueden ser unidireccionales
                />
              </Field>

            </div>

            <Modal.ButtonRow>
              <Button variant="secondary" onClick={model.closeEdgeModal} fill="outline">
                Cancel
              </Button>
              <Button 
                variant="primary" 
                onClick={model.confirmEdgeAction}
                disabled={!state.pendingEdgeLabel.trim()} 
              >
                {isEditing ? "Save Changes" : "Create Relationship"}
              </Button>
            </Modal.ButtonRow>
          </Modal>
        );
      })()}
      </div>
    </div>
  );
};
