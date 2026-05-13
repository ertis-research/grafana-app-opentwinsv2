import React, { useState, useRef, useCallback } from 'react';
import { SceneComponentProps } from '@grafana/scenes';
import { useStyles2, Button, Input, Spinner, IconButton, Icon } from '@grafana/ui';
import ReactFlow, { Background, Controls, Node } from 'reactflow';
//@ts-ignore
import 'reactflow/dist/style.css';

import { OntologyScene } from './OntologyScene';
import { nodeTypes } from 'components/Graph/nodes/nodeTypes';
import { getStyles } from './ontology.styles';

export const OntologyGraphSceneRenderer = ({ model }: SceneComponentProps<OntologyScene>) => {
  const state = model.useState();
  const styles = useStyles2(getStyles);
  
  // Local state
  const [uploadId, setUploadId] = useState('');
  const [showJsonLd, setShowJsonLd] = useState(false);
  const [jsonLdCopied, setJsonLdCopied] = useState(false);

  // References
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null); // Ref para el input de archivo oculto

  // --- Handlers ---
  const handleScroll = () => {
    if (!scrollRef.current) { return; }
    if (state.loadingList || !state.hasMore) { return; }
    
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    if (scrollHeight - scrollTop <= clientHeight + 50) {
      model.fetchOntologies();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) { return; }
    if (!uploadId.trim()) {
      alert('Please enter an Ontology ID before selecting a file.');
      return;
    }
    model.uploadTTL(uploadId, file);
    e.target.value = ''; // Reset input
  };

  const handleCopyJsonLd = () => {
    if (!state.rawJsonLd) { return; }
    navigator.clipboard.writeText(JSON.stringify(state.rawJsonLd, null, 2)).then(() => {
      setJsonLdCopied(true);
      setTimeout(() => setJsonLdCopied(false), 2000);
    });
  };

  const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
    model.selectNode(node.id);
    if (!node.data.expanded) { model.expandNode(node.id); }
  }, [model]);

  const onPaneClick = useCallback(() => { model.selectNode(null); }, [model]);

  // Derived variables
  const selectedNodeData = state.selectedNodeId ? state.allNodes.find((n: any) => n.id === state.selectedNodeId)?.data : null;
  const outgoingRelations = state.selectedNodeId ? state.allEdges.filter((e: any) => e.source === state.selectedNodeId) : [];
  const isDisabled = state.uploadingFile || !uploadId.trim();

  return (
    <div className={styles.wrapper}>
      
      {/* ========================================= */}
      {/* COLUMN 1: SIDEBAR (UPLOAD & SEARCH)       */}
      {/* ========================================= */}
      <div className={styles.sidebar}>
        
        {/* Row 1: Upload Card Form */}
        <div className={styles.uploadCard}>
          <h3 className={styles.cardTitle}>Upload TTL Ontology</h3>
          <div className={styles.uploadFormGroup}>
            <Input
              type="text"
              placeholder="Ontology ID..."
              value={uploadId}
              onChange={e => setUploadId(e.currentTarget.value)}
            />
            {/* Usamos un Botón de Grafana que acciona un input file oculto */}
            <Button 
              variant="primary" 
              fullWidth 
              disabled={isDisabled}
              onClick={() => fileInputRef.current?.click()}
              icon={state.uploadingFile ? "spinner" : "upload"}
            >
              {state.uploadingFile ? 'Uploading…' : 'Select & Upload File'}
            </Button>
            <input 
              type="file" 
              accept=".ttl" 
              style={{ display: 'none' }} 
              ref={fileInputRef}
              onChange={handleFileUpload} 
              disabled={isDisabled} 
            />
          </div>
        </div>

        {/* Row 2: Search and Infinite Scroll List */}
        <div className={styles.listCard}>
          <h3 className={styles.cardTitle}>Ontologies</h3>
          <div style={{ marginBottom: '12px' }}>
            <Input
              type="text"
              placeholder="Search ontologies..."
              value={state.searchQuery}
              prefix={<Icon name="search" />}
              onChange={(e) => model.setSearchQuery(e.currentTarget.value)}
            />
          </div>
          
          <div className={styles.scrollArea} onScroll={handleScroll} ref={scrollRef}>
            {state.ontologyList.map((ont: any) => (
              <div 
                key={ont.ontologyId} 
                className={`${styles.listItem} ${state.selectedOntologyId === ont.ontologyId ? styles.listItemSelected : ''}`}
                onClick={() => model.loadOntology(ont.ontologyId)}
              >
                {ont.ontologyId}
              </div>
            ))}
            
            {state.loadingList && (
              <div className={styles.loadingText}><Spinner inline={true} /> Loading more...</div>
            )}
            {!state.hasMore && state.ontologyList.length > 0 && (
              <div className={styles.loadingText}>No more items.</div>
            )}
            {!state.loadingList && state.ontologyList.length === 0 && (
              <div className={styles.loadingText}>No results found.</div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================= */}
      {/* COLUMN 2: GRAPH AREA & CONTROLS           */}
      {/* ========================================= */}
      <div className={styles.graphColumn}>
        
        {/* Top Controls: JSON-LD & Delete */}
        <div className={styles.graphHeader}>
          <div className={styles.graphTitle}>
            {state.selectedOntologyId ? `Viewing: ${state.selectedOntologyId}` : 'No ontology selected'}
          </div>
          <div className={styles.graphActions}>
            <Button
              variant={showJsonLd ? "primary" : "secondary"}
              fill={showJsonLd ? "solid" : "outline"}
              onClick={() => setShowJsonLd(!showJsonLd)}
              disabled={!state.rawJsonLd}
              icon="brackets-curly"
            >
              {showJsonLd ? 'Hide JSON-LD' : 'View JSON-LD'}
            </Button>
            <Button
              variant="destructive"
              icon={state.deletingOntology ? "spinner" : "trash-alt"}
              onClick={() => {
                if (window.confirm('Are you sure you want to delete this ontology?')) {
                  model.deleteOntology();
                }
              }}
              disabled={!state.selectedOntologyId || state.deletingOntology}
            >
              {state.deletingOntology ? 'Deleting...' : 'Delete Ontology'}
            </Button>
          </div>
        </div>

        {/* The React Flow Canvas */}
        <div className={styles.canvasContainer}>
          {state.loadingGraph && (
             <div className={styles.overlay}>
               <Spinner size={32} />
               <span style={{ marginLeft: '12px' }}>Building Graph…</span>
             </div>
          )}

          {!state.nodes.length && !state.loadingGraph && !state.error && (
            <div className={styles.emptyState}>
              <p>Select an ontology from the sidebar to explore its graph.</p>
            </div>
          )}

          {state.nodes.length > 0 && (
            <ReactFlow
              nodes={state.nodes}
              edges={state.edges}
              nodeTypes={nodeTypes}
              onNodesChange={model.onNodesChange}
              onNodeClick={onNodeClick}
              onPaneClick={onPaneClick}
              nodesConnectable={false}
              elementsSelectable={true}
              fitView
              minZoom={0.1}
              maxZoom={1.5}
            >
              <Background color="#ccc" gap={16} />
              <Controls />
            </ReactFlow>
          )}

          {/* Floating Details Panel */}
          {selectedNodeData && (
            <div className={styles.detailsPanel}>
              <div className={styles.detailsHeader}>
                <h3 className={styles.detailsTitle}>{selectedNodeData.label}</h3>
                <IconButton name="times" onClick={() => model.selectNode(null)} tooltip="Close details" />
              </div>

              <div className={styles.detailsContent}>
                <div className={styles.sectionTitle}>Types / Classes</div>
                <div className={styles.typeTags}>
                  {selectedNodeData.types?.length
                    ? selectedNodeData.types.map((t: string) => (
                      <span 
                        key={t} 
                        className={`${styles.tag} ${styles.interactiveTag}`} 
                        style={{ borderColor: selectedNodeData.color }}
                        onClick={() => model.navigateToNode(t)}
                        title={`Navigate to ${t}`}
                      >
                        {t}
                      </span>
                    ))
                    : <span className={styles.emptyText}>No types defined</span>
                  }
                </div>

                <div className={styles.sectionTitle}>Properties</div>
                {selectedNodeData.properties && Object.keys(selectedNodeData.properties).length > 0
                  ? (
                    <div className={styles.propertiesList}>
                      {Object.entries(selectedNodeData.properties).map(([key, value]) => (
                        <div key={key} className={styles.propertyItem}>
                          <span className={styles.propertyKey}>{key}</span>
                          <span className={styles.propertyValue}>{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  )
                  : <div className={styles.emptyText}>No literal properties</div>
                }

                <div className={styles.sectionTitle}>Relations (Out)</div>
                {outgoingRelations.length > 0
                  ? (
                    <div className={styles.relationsList}>
                      {outgoingRelations.map(edge => {
                        const targetNode = state.allNodes.find(n => n.id === edge.target);
                        return (
                          <div
                            key={edge.id}
                            className={styles.relationItem}
                            onClick={() => model.navigateToNode(edge.target)}
                          >
                            <span className={styles.relationLabel}>{edge.label}</span>
                            <span className={styles.relationTarget}>➔ {targetNode?.data?.label || edge.target}</span>
                          </div>
                        );
                      })}
                    </div>
                  )
                  : <div className={styles.emptyText}>No outgoing relations</div>
                }
              </div>
            </div>
          )}

          {/* JSON-LD Drawer */}
          {showJsonLd && state.rawJsonLd && (
            <div className={styles.jsonLdPanel}>
              <div className={styles.jsonLdPanelHeader}>
                 <div className={styles.graphTitle}>JSON-LD Source</div>
                 <div className={styles.graphActions}>
                   <Button variant="secondary" size="sm" icon={jsonLdCopied ? "check" : "copy"} onClick={handleCopyJsonLd}>
                     {jsonLdCopied ? 'Copied!' : 'Copy'}
                   </Button>
                   <IconButton name="times" onClick={() => setShowJsonLd(false)} tooltip="Close JSON-LD" />
                 </div>
              </div>
              <pre className={styles.jsonLdPre}>
                {JSON.stringify(state.rawJsonLd, null, 2)}
              </pre>
            </div>
          )}

          <div className={styles.controls}>
            <span className={styles.nodeCount}>{state.nodes.length} nodes · {state.edges.length} edges</span>
          </div>
        </div>
      </div>
    </div>
  );
}
