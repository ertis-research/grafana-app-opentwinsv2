import React, { useState } from 'react';
import { useStyles2, Spinner } from '@grafana/ui';
import { SceneComponentProps } from '@grafana/scenes';
import { getThingFormStyles } from './thingForm.styles';
import { ThingFormScene } from './ThingFormScene';
import { TabElement } from 'pages/TabManager';
import { dummyThing } from 'types/wot.types';
import { dummyState } from 'services/thingService';

export const ThingFormSceneRenderer = (entityName = "Thing", tabs: TabElement[]) =>{
  const ThingFormRenderer = ({ model }: SceneComponentProps<ThingFormScene>) => {
  const styles = useStyles2(getThingFormStyles);
  const [selectedTab, setSelectedTab] = useState(tabs[0].tabId);
  
  // Extraemos el estado que necesitamos del modelo
  const { mode, isLoading } = model.useState();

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
      <div style={{overflowY: "auto"}}>
        <div className={styles.formContainer} style={{ maxWidth: '800px' }}>
          {/* TAB SELECTOR (IF ONLY 1 NOT SHOW) */}
          {tabs.length >1 && 
            (<div className={styles.selectorContainer}> 
              {tabs.map((tab: TabElement) => 
                (<div key={tab.tabId.toString()} className={`${styles.selectorElement} ${selectedTab === tab.tabId ? styles.activeTab : ""}`} onClick={(e) => setSelectedTab(String(tab.tabId))}><span className={styles.selectorLabel}>{tab.label}</span></div>) )}
            </div>)
          }
          <form className={styles.formGroup} onSubmit={(e) => {e.preventDefault(); model.handleSaveClick(selectedTab === "thingDescription");}}>
              {tabs.map((tab: TabElement) => (selectedTab === tab.tabId && tab.component(dummyThing, dummyState, model)))}
              <div className={styles.buttonMenu}>
                <button type="submit" className={styles.primaryBtn}>Save {entityName}</button>
                <button className={styles.secondaryBtn} onClick={model.handleBackToList}>Cancel</button>
              </div>
          </form>
        </div>
      </div>
    </div>
  );
};
  return ThingFormRenderer;
}
