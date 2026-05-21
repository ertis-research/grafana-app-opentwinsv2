import React, { useCallback, useRef, useState } from 'react';
import ReactFlow, { Background, Controls, ReactFlowInstance, Node as FlowNode, Edge as FlowEdge } from 'reactflow';
import { Button, Alert, Spinner, Card, Input, useStyles2, IconButton, Menu, Modal } from '@grafana/ui';
//@ts-ignore
import 'reactflow/dist/style.css';

import { TwinFormScene } from './TwinFormScene';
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
  const [menu, setMenu] = useState<{ visible: boolean; x: number; y: number; type: 'node' | 'pane' | 'edge'; elementId?: string }>({ 
    visible: false, x: 0, y: 0, type: 'pane' 
  });

  // Handlers for Context Menu
  const onNodeContextMenu = useCallback((event: React.MouseEvent, node: FlowNode) => {
    event.preventDefault();
    setMenu({ visible: true, x: event.clientX, y: event.clientY, type: 'node', elementId: node.id });
  }, []);

  // NEW: Edge Right-Click Handler
  const onEdgeContextMenu = useCallback((event: React.MouseEvent, edge: FlowEdge) => {
    event.preventDefault();
    setMenu({ visible: true, x: event.clientX, y: event.clientY, type: 'edge', elementId: edge.id });
  }, []);

  const onPaneContextMenu = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    setMenu({ visible: true, x: event.clientX, y: event.clientY, type: 'pane' });
  }, []);

  const closeMenu = useCallback(() => {
    setMenu((prev) => ({ ...prev, visible: false }));
  }, []);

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
    if (menu.elementId)  { 
      model.removeNode(menu.elementId); 
      closeMenu(); 
    }
  };

  const handleToggleEdge = () => { 
    if (menu.elementId) { 
      model.toggleEdgeStatus(menu.elementId); 
      closeMenu(); 
    }
  };

  return (
    <div className={styles.container} onClick={closeMenu}>
      
      {/* Left Column: ReactFlow Editor */}
      <div className={styles.editorColumn} ref={reactFlowWrapper}>
        <ReactFlow
          nodes={state.nodes}
          edges={state.edges}
          nodeTypes={nodeTypes}
          onNodesChange={model.onNodesChange}
          onEdgesChange={model.onEdgesChange}
          onConnect={model.onConnect}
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
                <Menu.Item label="Delete Thing" icon="trash-alt" onClick={handleDeleteNode} destructive />
              )}
              {menu.type === 'edge' && (
                <Menu.Item label="Enable/Disable Relationship" icon="exchange-alt" onClick={handleToggleEdge} />
              )}
              {menu.type === 'pane' && (
                <Menu.Item label="Create Thing Here" icon="plus" onClick={handleAddNodeHere} />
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
              {state.selectedThing.links && state.selectedThing.links.length > 0 ? (
                <ul style={{ paddingLeft: '20px', margin: '4px 0 0 0' }}>
                  {state.selectedThing.links.map((link: any, idx: number) => (
                    <li key={idx} style={{ marginBottom: '4px' }}>
                      <span style={{ fontWeight: 500 }}>{link.rel || 'link'}</span>: 
                      <span style={{ marginLeft: '4px', wordBreak: 'break-all', color: '#888' }}>
                        {link.href}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div style={{ color: '#888' }}>No relationships defined.</div>
              )}
            </div>
            
            {/* Pushes the button to the bottom if content is short */}
            <div style={{ flexGrow: 1 }} />
            
            <Button 
              variant="primary" 
              onClick={model.addSelectedThingToTwin}
              icon="plus"
            >
              Add to Canvas
            </Button>
          </div>
        )}

        {/* Right Column: Persistent Sidebar */}
        <div className={styles.sidebarColumn}>

          <div className={styles.sidebarHeader} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Twin Editor</h3>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Button 
                  variant="secondary" 
                  onClick={model.openPreview} 
                  icon="eye"
                  disabled={state.nodes.length === 0}
                >
                  Preview JSON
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
            
            {/* NEW: Twin ID Input Field */}
            <div>
              <Input
                label="Twin ID (Required)"
                placeholder="e.g. urn:dev:ops:my-twin"
                value={state.twinId}
                onChange={(e) => model.onTwinIdChange(e.currentTarget.value)}
                required
              />
            </div>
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
              placeholder="Search Things by ID or name..."
              value={state.searchQuery}
              onChange={(e) => model.onSearchChange(e.currentTarget.value)}
            />
          </div>

          <div className={styles.thingsListContainer}>
            {/* Things Catalog */}
            <div className={styles.thingsList}>
              {state.things.map((thing) => (
                <Card
                  key={thing.id}
                  onClick={() => model.selectThing(thing)}
                  className={state.selectedThing?.id === thing.id ? styles.selectedCard : ''}
                >
                  <Card.Heading>{thing.title || thing.id}</Card.Heading>
                  <Card.Meta>ID: {thing.id}</Card.Meta>
                </Card>
              ))}

              {/* Empty state handle */}
              {state.things.length === 0 && !state.isLoadingThings && (
                <p style={{ textAlign: 'center', color: '#888' }}>
                  No Things found matching your search.
                </p>
              )}

              {/* Loading spinner for initial load or search load */}
              {state.isLoadingThings && state.things.length === 0 && (
                <Spinner style={{ alignSelf: 'center', marginTop: '20px' }} />
              )}

              {/* Load More Button (Pagination) */}
              {state.things.length > 0 && state.hasMoreThings && (
                <div className={styles.loadMoreContainer}>
                  <Button
                    variant="secondary"
                    fill="outline"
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
    </div>
  );
};
