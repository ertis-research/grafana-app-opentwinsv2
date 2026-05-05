import React, { useState, useEffect } from 'react';
import { useStyles2, Spinner } from '@grafana/ui';
import { getThingStyles } from './thingsStyles';
import { WoTThing } from './thingsTypes';
import { thingService } from 'services/thingService';

interface ThingDetailsSceneProps {
  thingId: string; // Recibimos SOLO el ID
  onBack: () => void;
}

type TabKey = 'overview' | 'properties' | 'links' | 'events' | 'rules' | 'raw';

export const ThingDetailsScene: React.FC<ThingDetailsSceneProps> = ({ thingId, onBack }) => {
  const styles = useStyles2(getThingStyles);
  
  // Estados de carga y datos
  const [thing, setThing] = useState<WoTThing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  // EL COMPONENTE SE CARGA SUS PROPIOS DATOS AL NACER
  useEffect(() => {
    setIsLoading(true);
    thingService.getThingById(thingId)
      .then((data) => {
        setThing(data as WoTThing); // Asumimos que devuelve el objeto completo
      })
      .catch((err) => {
        console.error("Error al cargar los detalles del Thing:", err);
        setThing(null);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [thingId]);

  // Renderizador de JSON helper
  const renderJsonBlock = (data: any) => (
    <pre className={styles.codeBlock}>
      {JSON.stringify(data, null, 2)}
    </pre>
  );

  // --- VISTA DE CARGA ---
  if (isLoading) {
    return (
      <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Spinner size="lg" />
        <p style={{ marginTop: '16px' }}>Loading Thing data...</p>
      </div>
    );
  }

  // --- VISTA DE ERROR / NO ENCONTRADO ---
  if (!thing) {
    return (
      <div className={styles.container}>
        <div className={styles.headerBar}>
          <h2>Thing Not Found</h2>
          <button className={styles.secondaryBtn} onClick={onBack}>&larr; Back to list</button>
        </div>
        <p>Could not load the details for ID: <strong>{thingId}</strong></p>
      </div>
    );
  }

  // --- VISTA PRINCIPAL CON DATOS ---
  return (
    <div className={styles.container}>
      <div className={styles.headerBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button className={styles.secondaryBtn} onClick={onBack}>
            &larr; Back
          </button>
          <h2 style={{ margin: 0 }}>{thing.title || 'Unknown Thing'}</h2>
        </div>
        <span className={styles.badge}>{thing.id}</span>
      </div>

      <div className={styles.detailsLayout}>
        {/* Left Side: Vertical Menu */}
        <div className={styles.verticalMenu}>
          <button 
            className={`${styles.menuItem} ${activeTab === 'overview' ? styles.menuItemActive : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            📋 Overview
          </button>
          
          {thing.properties && Object.keys(thing.properties).length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'properties' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('properties')}
            >
              ⚙️ Properties
            </button>
          )}

          {thing.links && thing.links.length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'links' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('links')}
            >
              🔗 Links
            </button>
          )}

          {thing['otv2:subscribedEvents'] && thing['otv2:subscribedEvents'].length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'events' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('events')}
            >
              📡 Subscribed Events
            </button>
          )}

          {thing['otv2:rules'] && Object.keys(thing['otv2:rules']).length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'rules' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('rules')}
            >
              🤖 Rules & Logic
            </button>
          )}

          <button 
            className={`${styles.menuItem} ${activeTab === 'raw' ? styles.menuItemActive : ''}`}
            onClick={() => setActiveTab('raw')}
          >
            {`{ }`} Raw JSON
          </button>
        </div>

        {/* Right Side: Content Area */}
        <div className={styles.detailsContent}>
          {activeTab === 'overview' && (
            <>
              <h3>General Information</h3>
              <div className={styles.dataCard}>
                <div className={styles.dataHeader}>Context</div>
                {renderJsonBlock(thing['@context'])}
              </div>
              {thing.description && (
                <div className={styles.dataCard}>
                  <div className={styles.dataHeader}>Description</div>
                  <p style={{ margin: 0 }}>{thing.description}</p>
                </div>
              )}
            </>
          )}

          {activeTab === 'properties' && thing.properties && (
            <>
              <h3>Thing Properties</h3>
              {Object.entries(thing.properties).map(([key, prop]: [string, any]) => (
                <div key={key} className={styles.dataCard}>
                  <div className={styles.dataHeader}>
                    {key} 
                    {prop.readOnly && <span style={{ marginLeft: '8px', color: '#ff9830', fontSize: '11px' }}>(Read Only)</span>}
                  </div>
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <div><strong>Type:</strong> <span className={styles.badge}>{prop.type || 'unknown'}</span></div>
                    {prop['otv2:jsonLogic'] && (
                      <div style={{ marginTop: '8px' }}>
                        <strong>Logic (otv2:jsonLogic):</strong>
                        {renderJsonBlock(prop['otv2:jsonLogic'])}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}

          {activeTab === 'links' && thing.links && (
            <>
              <h3>Linked Resources</h3>
              {thing.links.map((link: any, index: number) => (
                <div key={index} className={styles.dataCard}>
                  <div className={styles.dataHeader}>Rel: {link.rel}</div>
                  <div><strong>Href:</strong> <a href={link.href} target="_blank" rel="noreferrer" style={{ color: '#3274d9' }}>{link.href}</a></div>
                  <div><strong>Type:</strong> <span className={styles.badge}>{link.type}</span></div>
                </div>
              ))}
            </>
          )}

          {activeTab === 'events' && thing['otv2:subscribedEvents'] && (
            <>
              <h3>Subscribed Events</h3>
              {thing['otv2:subscribedEvents'].map((event: any, index: number) => (
                <div key={index} className={styles.dataCard}>
                  <div className={styles.dataHeader}>Event: {event['otv2:event']}</div>
                  {renderJsonBlock(event)}
                </div>
              ))}
            </>
          )}

          {activeTab === 'rules' && thing['otv2:rules'] && (
            <>
              <h3>Rules & Internal Logic</h3>
              {Object.entries(thing['otv2:rules']).map(([ruleName, ruleDef]: [string, any]) => (
                <div key={ruleName} className={styles.dataCard}>
                  <div className={styles.dataHeader}>Rule: {ruleName}</div>
                  {renderJsonBlock(ruleDef)}
                </div>
              ))}
            </>
          )}

          {activeTab === 'raw' && (
            <>
              <h3>Raw Thing Description</h3>
              {renderJsonBlock(thing)}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
