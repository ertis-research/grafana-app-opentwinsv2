import { SceneComponentProps } from "@grafana/scenes";
import { KnowledgeGraphScene } from "components/Graph/knowledgeGraph/KnowledgeGraphScene";
import { ListSplitRenderer } from "pages/listsplitview/ListSplitRenderer";
import React, { useRef, useState } from "react";
import { ExportButton } from "components/ExportButton/ExportButton";
import type { OntologyScene } from "./OntologyScene";
import { getStyles } from "./ontology.styles";
import { Button, Input, useStyles2 } from "@grafana/ui";

export const OntologyRenderer = ({model, entity, graphScene}: SceneComponentProps<any> & {entity: string} & {graphScene: KnowledgeGraphScene}) => {
  const typedModel = model as OntologyScene;
  const styles = useStyles2(getStyles)
  const state = typedModel.useState();
  const [uploadId, setUploadId] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null); // Ref para el input de archivo oculto
  const isDisabled = state.uploading || !uploadId.trim();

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

  const ontologyInput = (<div className={styles.uploadCard}>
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
              icon={state.uploading ? "spinner" : "upload"}
            >
              {state.uploading ? 'Uploading…' : 'Select & Upload File'}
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
        </div>)
  
  const exportButton = <ExportButton itemId={state.selected} formats={['ttl', 'jsonld']} fetchExport={typedModel.exportOntology}/>;

  return <ListSplitRenderer model={model} inputComponent={ontologyInput} viewComponent={<graphScene.Component model={graphScene}/>} headerActions={exportButton} entityName={entity}/>
}
