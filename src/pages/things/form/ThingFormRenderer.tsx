import React from 'react';
import { TextArea, useStyles2, Spinner } from '@grafana/ui';
import { SceneComponentProps } from '@grafana/scenes';
import { getThingFormStyles } from './thingForm.styles';
import { ThingFormScene } from './ThingFormScene';

export const ThingFormSceneRenderer = (entityName: string = "Thing") =>{
  return  ({ model }: SceneComponentProps<ThingFormScene>) => {
  const styles = useStyles2(getThingFormStyles);
  
  // Extraemos el estado que necesitamos del modelo
  const { mode, jsonString, error, isLoading } = model.useState();

  if (isLoading) {
    return (
      <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.headerBar}>
        <h2>{mode === 'create' ? `Create New ${entityName}` : `Edit ${entityName}`}</h2>
        <button className={styles.secondaryBtn} onClick={model.handleBackToList}>&larr; Back to list</button>
      </div>
      
      <div className={styles.formContainer} style={{ maxWidth: '800px' }}>
        <div className={styles.formGroup}>
          <label className={styles.label}>Thing Description (JSON format)</label>
          
          {error && (
            <div style={{ color: '#e02f44', backgroundColor: 'rgba(224, 47, 68, 0.1)', padding: '8px', borderRadius: '4px', fontSize: '13px', marginBottom: '8px' }}>
              {error}
            </div>
          )}
          
          <TextArea
            value={jsonString}
            onChange={(e) => model.setJsonString(e.currentTarget.value)}
            rows={20}
            invalid={!!error}
            style={{ fontFamily: 'monospace', fontSize: '13px', flexGrow: '1' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
          <button className={styles.primaryBtn} onClick={model.handleSaveClick}>Save {entityName}</button>
          <button className={styles.secondaryBtn} onClick={model.handleBackToList}>Cancel</button>
        </div>
      </div>
    </div>
  );
};
}