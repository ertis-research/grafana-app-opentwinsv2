import React, { useState, useEffect } from 'react';
import { TextArea, useStyles2, Spinner } from '@grafana/ui';
import { thingService } from 'services/thingService';
import { WoTThing } from 'utils/types';
import { getThingFormStyles } from './thingFormScene.styles';

interface ThingFormSceneProps {
  mode: SceneMode
  thingId?: string;
}

type SceneMode = 'create' | 'edit';

export const ThingFormScene: React.FC<ThingFormSceneProps> = ({ mode, thingId }) => {
  const styles = useStyles2(getThingFormStyles);
  
  const [jsonString, setJsonString] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(mode === 'edit');

  useEffect(() => {
    if (mode === 'edit' && thingId) {
      setIsLoading(true);
      thingService.getThingById(thingId)
        .then((data) => {
          if (data) {
            setJsonString(JSON.stringify(data, null, 2));
          }
        })
        .catch(() => setError('Error loading Thing data.'))
        .finally(() => setIsLoading(false));
    } else {
      // Template para mode === 'create'
      const template = {
        id: "urn:dev:ops:new-thing",
        title: "New Thing",
        description: "",
        "@context": "https://www.w3.org/2019/wot/td/v1"
      };
      setJsonString(JSON.stringify(template, null, 2));
    }
  }, [mode, thingId]);

  const handleBackToList = () => {
    window.history.back();
  }

  const handleSaveClick = async () => {
    setError(null);
    try {
      const parsedThing = JSON.parse(jsonString) as WoTThing;
      if (!parsedThing.id || parsedThing.id.trim() === '') {
        setError('Validation Error: The "id" property is required.');
        return;
      }
      
      if (mode === 'create') {
        await thingService.postThing(parsedThing);
      } else if (mode === 'edit' && parsedThing.id) {
        // Descomenta tu función put:
        // await thingService.putThing(parsedThing.id, parsedThing);
      }
      handleBackToList(); // Volver a la lista
    } catch (err) {
      setError('Invalid JSON format or API error. Please check your syntax.');
    }
  };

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
        <h2>{mode === 'create' ? 'Create New Thing' : 'Edit Thing'}</h2>
        <button className={styles.secondaryBtn} onClick={handleBackToList}>&larr; Back to list</button>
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
            onChange={(e) => setJsonString(e.currentTarget.value)}
            rows={20}
            invalid={!!error}
            style={{ fontFamily: 'monospace', fontSize: '13px' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
          <button className={styles.primaryBtn} onClick={handleSaveClick}>Save Thing</button>
          <button className={styles.secondaryBtn} onClick={handleBackToList}>Cancel</button>
        </div>
      </div>
    </div>
  );
};
