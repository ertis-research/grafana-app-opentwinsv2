import React from 'react';
import {
  SceneComponentProps,
} from '@grafana/scenes';
import { useStyles2, Spinner, Button } from '@grafana/ui';
import { getThingDetailsStyles } from './thingDetails.styles';
import { ThingDetailsScene } from './ThingDetailsScene';
import { TabElement } from '../../TabManager';
import { TabKey } from "../../../app-constants";

export const ThingsDetailsSideTab = ({ model, tabId, tabLabel }: SceneComponentProps<ThingDetailsScene> & {tabId: TabKey} & {tabLabel: string}) => {
  const styles = useStyles2(getThingDetailsStyles);
  const {activeTab} = model.useState();
  return (
    <button 
      className={`${styles.menuItem} ${activeTab === tabId ? styles.menuItemActive : ''}`}
      onClick={() => model.setActiveTab(tabId)}
    >
      {tabLabel}
    </button>
  )
}

export const ThingsDetailsSideMenu = ({ model, tabs }: SceneComponentProps<ThingDetailsScene> & {tabs: TabElement[]}) => {
  const styles = useStyles2(getThingDetailsStyles);
  const {thing} = model.useState();

  return (
    <div className={styles.verticalMenu}>
        {tabs.map((tabElement: TabElement) => (thing !== null && tabElement.condition(thing) && 
        <ThingsDetailsSideTab key={tabElement.tabId.toString()} tabLabel={tabElement.label!} model ={model} tabId={tabElement.tabId}/>))}
    </div>)
}

export const ThingDetailsSceneRenderer = ({ model, tabs }: SceneComponentProps<ThingDetailsScene> & {tabs: TabElement[]}) => {
  const { thing, thingState, isLoading, activeTab } = model.useState();
  const state = model.useState();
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
      <div className = {`${ styles.container } page-initial`} >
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
        <ThingsDetailsSideMenu model={model} tabs={tabs}/>

        {/* Right Side: Content Area Routing */}
        <div className={styles.detailsContent}>
          {tabs.map((TabElement) => (
            activeTab === TabElement.tabId && TabElement.component(thing, thingState, state, model)
          ))}
        </div>
        </div>
      </div>
    );
}

