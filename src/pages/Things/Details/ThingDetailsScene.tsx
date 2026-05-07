import React, { useState, useEffect } from 'react';
import { useStyles2, Spinner, Button } from '@grafana/ui';
import { thingService } from 'services/thingService';
import { WoTThing } from 'utils/types';
import { getThingDetailsStyles } from './thingDetailsScene.styles';

import { OverviewTab } from './tabs/OverviewTab';
import { PropertiesTab } from './tabs/PropertiesTab';
import { RelationsTab } from './tabs/RelationsTab';
import { ActionsTab } from './tabs/ActionsTab';
import { EventsTab } from './tabs/EventsTab';
import { SubscribedEventsTab } from './tabs/SubscribedEventsTab';
import { RulesTab } from './tabs/RulesTab';
import { RawJsonTab } from './tabs/RawJsonTab';

interface ThingDetailsSceneProps {
  thingId: string;
}

type TabKey = 'overview' | 'properties' | 'relations' | 'actions' | 'events' | 'subscribedEvents' | 'rules' | 'raw';

export const ThingDetailsScene: React.FC<ThingDetailsSceneProps> = ({ thingId }) => {
  const styles = useStyles2(getThingDetailsStyles);
  
  // Component States
  const [thing, setThing] = useState<WoTThing | null>(null);
  const [thingState, setThingState] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  useEffect(() => {
    const fetchThingData = async () => {
      setIsLoading(true); 
      
      try {
        // Fetch TD and current State concurrently
        const [tdData, stateData] = await Promise.all([
          thingService.getThingById(thingId),
          thingService.getThingStateById(thingId).catch(() => ({})) // Fallback to empty object if state fails
        ]);
        
        setThing(tdData as WoTThing);
        setThingState(stateData || {});
      } catch (err) {
        console.error("Error loading Thing details or state:", err);
        setThing(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchThingData();
  }, [thingId]);

  const handleBackToList = () => {
    window.history.back();
  }

  // --- LOADING VIEW ---
  if (isLoading) {
    return (
      <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Spinner size="lg" />
        <p style={{ marginTop: '16px' }}>Loading Thing data and state...</p>
      </div>
    );
  }

  // --- ERROR / NOT FOUND VIEW ---
  if (!thing) {
    return (
      <div className={styles.container}>
        <div className={styles.headerBar}>
          <h2>Thing Not Found</h2>
          <Button variant='secondary' fill='outline' size='md' onClick={handleBackToList}>
            &larr; Back
          </Button>
        </div>
        <p>Could not load the details for ID: <strong>{thingId}</strong></p>
      </div>
    );
  }

  // --- MAIN VIEW WITH DATA ---
  return (
    <div className={styles.container}>
      <div className={styles.headerBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Button variant='secondary' fill='outline' size='md' onClick={handleBackToList}>
            &larr; Back
          </Button>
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
            Overview
          </button>
          
          {thing.properties && Object.keys(thing.properties).length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'properties' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('properties')}
            >
              Properties
            </button>
          )}

          {thing.links && thing.links.length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'relations' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('relations')}
            >
              Relations (Links)
            </button>
          )}

          {thing.actions && Object.keys(thing.actions).length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'actions' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('actions')}
            >
              Actions
            </button>
          )}

          {thing.events && Object.keys(thing.events).length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'events' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('events')}
            >
              Events
            </button>
          )}

          {thing['otv2:subscribedEvents'] && thing['otv2:subscribedEvents'].length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'subscribedEvents' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('subscribedEvents')}
            >
              Subscribed events
            </button>
          )}

          {thing['otv2:rules'] && Object.keys(thing['otv2:rules']).length > 0 && (
            <button 
              className={`${styles.menuItem} ${activeTab === 'rules' ? styles.menuItemActive : ''}`}
              onClick={() => setActiveTab('rules')}
            >
              Rules & Logic
            </button>
          )}

          <button 
            className={`${styles.menuItem} ${activeTab === 'raw' ? styles.menuItemActive : ''}`}
            onClick={() => setActiveTab('raw')}
          >
            Raw JSON
          </button>
        </div>

        {/* Right Side: Content Area Routing */}
        <div className={styles.detailsContent}>
          {activeTab === 'overview' && <OverviewTab thing={thing} thingState={thingState}/>}
          {activeTab === 'properties' && <PropertiesTab thing={thing} thingState={thingState}/>}
          {activeTab === 'relations' && <RelationsTab thing={thing}/>}
          {activeTab === 'actions' && <ActionsTab thing={thing}/>}
          {activeTab === 'events' && <EventsTab thing={thing}/>}
          {activeTab === 'subscribedEvents' && <SubscribedEventsTab thing={thing}/>}
          {activeTab === 'rules' && <RulesTab thing={thing}/>}
          {activeTab === 'raw' && <RawJsonTab thing={thing}/>}
        </div>
      </div>
    </div>
  );
};
