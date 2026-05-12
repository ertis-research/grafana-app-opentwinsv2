import React from 'react';
import {
  SceneComponentProps,
} from '@grafana/scenes';
import { useStyles2, Spinner, Button } from '@grafana/ui';
import { getThingDetailsStyles } from './thingDetails.styles';
 
import { OverviewTab } from './tabs/OverviewTab';
import { PropertiesTab } from './tabs/PropertiesTab';
import { RelationsTab } from './tabs/RelationsTab';
import { ActionsTab } from './tabs/ActionsTab';
import { EventsTab } from './tabs/EventsTab';
import { SubscribedEventsTab } from './tabs/SubscribedEventsTab';
import { RulesTab } from './tabs/RulesTab';
import { RawJsonTab } from './tabs/RawJsonTab';
import { ThingDetailsScene } from './ThingDetailsScene';

export const ThingDetailsSceneRenderer = ({ model }: SceneComponentProps<ThingDetailsScene>) => {
  const { thing, thingState, isLoading, activeTab } = model.useState();
  const styles = useStyles2(getThingDetailsStyles);
 
  // --- LOADING ---
  if(isLoading) {
      return (
        <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Spinner size="lg" />
          <p style={{ marginTop: '16px' }}>Loading Thing data and state...</p>
        </div>
      );
    }
  
    // --- ERROR / NOT FOUND VIEW ---
    if(!thing) {
      return (
        <div className={styles.container}>
          <div className={styles.headerBar}>
            <h2>Thing Not Found</h2>
            <Button variant='secondary' fill='outline' size='md' onClick={model.handleBackToList}>
              &larr; Back
            </Button>
          </div>
          <p>Could not load the details for ID: <strong>{model.state.thingId}</strong></p>
        </div>
      );
    }
  
    // --- MAIN VIEW WITH DATA ---
    return(
      <div className = { styles.container } >
        <div className={styles.headerBar}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Button variant='secondary' fill='outline' size='md' onClick={model.handleBackToList}>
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
              onClick={() => model.setActiveTab('overview')}
            >
              Overview
            </button>
            
            {thing.properties && Object.keys(thing.properties).length > 0 && (
              <button 
                className={`${styles.menuItem} ${activeTab === 'properties' ? styles.menuItemActive : ''}`}
                onClick={() => model.setActiveTab('properties')}
              >
                Properties
              </button>
            )}
  
            {thing.links && thing.links.length > 0 && (
              <button 
                className={`${styles.menuItem} ${activeTab === 'relations' ? styles.menuItemActive : ''}`}
                onClick={() => model.setActiveTab('relations')}
              >
                Relations (Links)
              </button>
            )}
  
            {thing.actions && Object.keys(thing.actions).length > 0 && (
              <button 
                className={`${styles.menuItem} ${activeTab === 'actions' ? styles.menuItemActive : ''}`}
                onClick={() => model.setActiveTab('actions')}
              >
                Actions
              </button>
            )}
  
            {thing.events && Object.keys(thing.events).length > 0 && (
              <button 
                className={`${styles.menuItem} ${activeTab === 'events' ? styles.menuItemActive : ''}`}
                onClick={() => model.setActiveTab('events')}
              >
                Events
              </button>
            )}
  
            {thing['otv2:subscribedEvents'] && thing['otv2:subscribedEvents'].length > 0 && (
              <button 
                className={`${styles.menuItem} ${activeTab === 'subscribedEvents' ? styles.menuItemActive : ''}`}
                onClick={() => model.setActiveTab('subscribedEvents')}
              >
                Subscribed events
              </button>
            )}
  
            {thing['otv2:rules'] && Object.keys(thing['otv2:rules']).length > 0 && (
              <button 
                className={`${styles.menuItem} ${activeTab === 'rules' ? styles.menuItemActive : ''}`}
                onClick={() => model.setActiveTab('rules')}
              >
                Rules & Logic
              </button>
            )}
  
            <button 
              className={`${styles.menuItem} ${activeTab === 'raw' ? styles.menuItemActive : ''}`}
              onClick={() => model.setActiveTab('raw')}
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
}

