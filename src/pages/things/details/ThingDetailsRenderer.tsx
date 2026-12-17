import React, { useState } from 'react';
import { css } from '@emotion/css';
import {
  SceneComponentProps,
} from '@grafana/scenes';
import { useStyles2, Spinner, Button, Alert, ConfirmModal, RefreshPicker } from '@grafana/ui';
import { AUTO_REFRESH_INTERVALS } from 'pages/machineLearning/models/list/MachineLearningListScene';
import { getThingDetailsStyles } from './thingDetails.styles';
import { ThingDetailsScene } from './ThingDetailsScene';
import { TabElement } from '../../TabManager';
import { TabKey } from "../../../app-constants";
import { WoTThing } from 'types/wot.types';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';

/**
 * Tab to show: the requested one, or the overview when it does not apply to this Thing. The URL can ask
 * for a tab whose condition fails (e.g. `?tab=connection` on a connection without that `@type`), which
 * would otherwise leave the content area empty and no menu entry highlighted.
 */
export const resolveEffectiveTab = (activeTab: TabKey, tabs: TabElement[], thing: WoTThing): TabKey => {
  const requested = tabs.find((tabElement) => tabElement.tabId === activeTab);
  return requested !== undefined && requested.condition(thing) ? activeTab : 'overview';
};

export const ThingsDetailsSideTab = ({ model, tabId, tabLabel, activeTab }: SceneComponentProps<ThingDetailsScene> & {tabId: TabKey} & {tabLabel: string} & {activeTab: TabKey}) => {
  const styles = useStyles2(getThingDetailsStyles);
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
  const {thing, activeTab} = model.useState();
  const effectiveTab = thing !== null ? resolveEffectiveTab(activeTab, tabs, thing) : activeTab;

  return (
    <div className={styles.verticalMenu}>
        {tabs.map((tabElement: TabElement) => (thing !== null && tabElement.condition(thing) &&
        <ThingsDetailsSideTab key={tabElement.tabId.toString()} tabLabel={tabElement.label!} model ={model} tabId={tabElement.tabId} activeTab={effectiveTab}/>))}
    </div>)
}

const noticesClassName = css`
  flex: none !important;
  &:empty {
    display: none;
  }
  & > div:last-child {
    margin-bottom: 0;
  }
`;

/** Props of {@link DeleteThingButton}. */
export interface DeleteThingButtonProps {
  /** What is being deleted, in lower case, for the texts ("thing", "connection"). */
  entityLabel: string;
  entityName: string;
  onDelete: () => Promise<void>;
  isDeleting: boolean;
}

/**
 * Icon-only destructive button of the details header that asks for confirmation before deleting.
 * A failed delete is shown by {@link ThingDetailsSceneRenderer} under the header, not here.
 */
export const DeleteThingButton = ({ entityLabel, entityName, onDelete, isDeleting }: DeleteThingButtonProps) => {
  const [isConfirmOpen, setConfirmOpen] = useState(false);
  // Viewers cannot delete: the proxy would answer 403
  if (!getOpenTwinsPermissions().canEdit) {
    return null;
  }
  return (
    <>
      <Button
        variant="destructive"
        fill="outline"
        icon={isDeleting ? 'spinner' : 'trash-alt'}
        tooltip={isDeleting ? 'Deleting…' : `Delete ${entityLabel}`}
        aria-label={`Delete ${entityLabel}`}
        disabled={isDeleting}
        onClick={() => setConfirmOpen(true)}
      />
      <ConfirmModal
        isOpen={isConfirmOpen}
        title={`Delete ${entityLabel}`}
        body={`Delete the ${entityLabel} "${entityName}"? This cannot be undone.`}
        confirmText="Delete"
        onConfirm={() => {
          setConfirmOpen(false);
          void onDelete();
        }}
        onDismiss={() => setConfirmOpen(false)}
      />
    </>
  );
};

/** Delete action of a Thing-like scene (Things and connections) wired to its state. */
export const ThingDeleteAction = ({ model, entityLabel }: { model: ThingDetailsScene; entityLabel: string }) => {
  const { thing, thingId, isDeleting } = model.useState();
  return (
    <DeleteThingButton
      entityLabel={entityLabel}
      entityName={thing?.title || thingId}
      onDelete={model.deleteThing}
      isDeleting={Boolean(isDeleting)}
    />
  );
};

/** Props of {@link DetailsReloadAction}. */
export interface DetailsReloadActionProps {
  /** Only the reload members are required, so subclasses such as the pipeline scene fit without casts. */
  model: Pick<ThingDetailsScene, 'useState' | 'reloadDetails' | 'setAutoRefreshInterval'>;
  /** What is reloaded, in lower case, for the tooltip ("thing", "connection", "pipeline"). */
  entityLabel: string;
}

/**
 * Reload control of the details header, the same on Things, connections and pipelines: reloads now and
 * lets the user pick how often it reloads by itself.
 */
export const DetailsReloadAction = ({ model, entityLabel }: DetailsReloadActionProps) => {
  const { autoRefreshInterval, isRefreshing } = model.useState();
  return (
    <RefreshPicker
      text="Reload"
      tooltip={`Reload the ${entityLabel} now, or choose how often it reloads by itself`}
      intervals={AUTO_REFRESH_INTERVALS}
      value={autoRefreshInterval}
      isLoading={isRefreshing}
      onRefresh={model.reloadDetails}
      onIntervalChanged={model.setAutoRefreshInterval}
    />
  );
};

const BackButton = ({ onClick }: { onClick: () => void }) => (
  <Button variant="secondary" fill="outline" icon="arrow-left" tooltip="Back" aria-label="Back" onClick={onClick} />
);

/**
 * @param headerActions Icon-only controls (delete, edit...) on the right of the single-row header.
 * @param notices Messages shown under the header on every tab; takes no height when empty.
 */
export const ThingDetailsSceneRenderer = ({
  model,
  tabs,
  headerActions,
  notices,
}: SceneComponentProps<ThingDetailsScene> & { tabs: TabElement[]; headerActions?: React.ReactNode; notices?: React.ReactNode }) => {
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
            <div className={styles.headerMain}>
              <BackButton onClick={model.handleBackToList} />
              <h2 className={styles.headerTitle}>Thing Not Found</h2>
            </div>
          </div>
          <p>Could not load the details for ID: <strong>{model.state.thingId}</strong></p>
        </div>
      );
    }
  
    // --- MAIN VIEW WITH DATA ---
    const effectiveTab = resolveEffectiveTab(activeTab, tabs, thing);
    return(
      <div className = {`${ styles.container } page-initial`} >
        <div className={styles.headerBar}>
          <div className={styles.headerMain}>
            <BackButton onClick={model.handleBackToList} />
            <div className={styles.headerText}>
              <h2 className={styles.headerTitle} title={thing.title}>{thing.title || 'Unknown Thing'}</h2>
              {/* Full id on hover: long ids are cut with an ellipsis */}
              <span className={styles.headerId} title={thing.id}>{thing.id}</span>
            </div>
          </div>
          {headerActions && <div className={styles.headerActions}>{headerActions}</div>}
        </div>
        {(notices || state.deleteError || state.refreshError) && (
          // The details page stretches its direct children; the notices only take the height they need (none if empty)
          <div className={noticesClassName}>
            {state.deleteError && <Alert severity="error" title={state.deleteError} onRemove={model.clearDeleteError} />}
            {state.refreshError && <Alert severity="error" title={state.refreshError} onRemove={model.clearRefreshError} />}
            {notices}
          </div>
        )}

        <div className={styles.detailsLayout}>
        {/* Left Side: Vertical Menu */}
        <ThingsDetailsSideMenu model={model} tabs={tabs}/>

        {/* Right Side: Content Area Routing */}
        <div className={styles.detailsContent}>
          {tabs.map((TabElement) => (
            effectiveTab === TabElement.tabId && TabElement.component(thing, thingState, state, model)
          ))}
        </div>
        </div>
      </div>
    );
}

