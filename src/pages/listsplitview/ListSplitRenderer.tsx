import { SceneComponentProps } from "@grafana/scenes";
import { ListItem, ListSplitScene } from "./ListSplitScene";
import { Button, ConfirmModal, Icon, IconButton, IconName, Input, Spinner, useStyles2 } from "@grafana/ui";
import React, { useEffect, useRef, useState } from "react";
import { getStyles } from "./listSplit.styles";
import { EmptyStateIcon } from "components/EmptyState/EmptyStateIcon";
import { useParams } from "react-router-dom";
import { LIST_SPLIT_ITEM_ROUTE_PARAM } from "./listSplitPage";
import { getOpenTwinsPermissions } from "utils/utils.permissions";

export const ListSplitRenderer = ( {
  model, 
  inputComponent, 
  viewComponent, 
  headerComponent, 
  headerActions,
  entityName, 
  unselectedHint,
  emptyStateIcon,
  listTitle,
  listIcon,
  showReloadButton = false,
  loadingMessage = "Building Graph"
}:  
  SceneComponentProps<ListSplitScene> & 
  /** Create/import controls above the list; `null` hides the whole block (e.g. for read-only Viewers). */
  {inputComponent: React.JSX.Element | null} & 
  {viewComponent: React.JSX.Element} & 
  {entityName: string} & 
  {headerComponent?: React.JSX.Element} & 
  {headerActions?: React.JSX.Element} &
  /** Replaces the header with this text (no title or actions) while nothing is selected. */
  {unselectedHint?: string} &
  /** Icon shown centered in the canvas while nothing is selected; nothing is drawn when omitted. */
  {emptyStateIcon?: IconName} &
  /** Plural sidebar list title (e.g. "Twins"); when omitted the capitalised entityName is shown. */
  {listTitle?: string} &
  /** Small icon shown before listTitle in the sidebar list header. */
  {listIcon?: IconName} &
  {showReloadButton?: boolean} & 
  {loadingMessage?: string}) => {
    const state = model.useState();
    const styles = useStyles2(getStyles);
    const { canEdit } = getOpenTwinsPermissions();

    const [showJsonLd, setShowJsonLd] = useState(false);
    const [jsonLdCopied, setJsonLdCopied] = useState(false);
    const [isScrollable, setIsScrollable] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    const scrollRef = useRef<HTMLDivElement>(null);

    // The URL is the source of truth for the selected item (direct links, back/forward navigation)
    const routeItemId = useParams()[LIST_SPLIT_ITEM_ROUTE_PARAM];
    useEffect(() => {
        model.syncSelectionWithRoute(routeItemId);
    }, [model, routeItemId]);

    // --- Handlers ---
    const handleScroll = () => {
        if (!scrollRef.current) { return; }
        if (state.loadingList || !state.hasMore) { return; }
        if (!isScrollable) {return; }

        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
        if (scrollHeight - scrollTop <= clientHeight + 50) {
            model.fetch();
        }
    };

    const checkScrollbar = () => {
        if (scrollRef.current) {
            const { scrollHeight, clientHeight } = scrollRef.current;
            // If the total content is taller than the visible box, it has a scrollbar
            setIsScrollable(scrollHeight > clientHeight);
        }
    };

    useEffect(()=>{
        checkScrollbar();
        window.addEventListener('resize', checkScrollbar);
        return () => window.removeEventListener('resize', checkScrollbar);
    }, [state.list])

    const handleCopyJsonLd = () => {
        if (!state.rawJsonLd) { return; }
        navigator.clipboard.writeText(JSON.stringify(state.rawJsonLd, null, 2)).then(() => {
            setJsonLdCopied(true);
            setTimeout(() => setJsonLdCopied(false), 2000);
        });
    };

    const unselectedHeader = unselectedHint ? <p className={styles.unselectedHint}>{unselectedHint}</p> : null;

    const viewHeader = (
        <>
          <div className={styles.graphTitle}>
            {state.selected ? `Viewing: ${state.selected}` : `No ${entityName} selected`}
          </div>
          <div className={styles.graphActions}>
            {state.selected && showReloadButton && <Button
              variant="secondary"
              icon="sync"
              fill="outline"
              disabled={!(!state.error && !state.loadingView && !state.loadingList)}
              onClick={() => model.load(state.selected!)}
            >Reload {entityName}</Button>}
            <Button
              variant={showJsonLd ? "primary" : "secondary"}
              fill={showJsonLd ? "solid" : "outline"}
              onClick={() => setShowJsonLd(!showJsonLd)}
              disabled={!state.rawJsonLd}
              icon="brackets-curly"
            >
              {showJsonLd ? 'Hide JSON-LD' : 'View JSON-LD'}
            </Button>
            {headerActions}
            {canEdit && (
              <Button
                variant="destructive"
                icon={state.deleting ? "spinner" : "trash-alt"}
                onClick={() => setIsDeleteModalOpen(true)}
                disabled={!state.selected || state.deleting}
              >
                {state.deleting ? 'Deleting...' : `Delete ${entityName}`}
              </Button>
            )}
          </div>
        </>)

    return (
    <div className={styles.wrapper}>
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title={`Delete ${entityName}`}
        body={`Delete the ${entityName} "${state.selected}"? This cannot be undone.`}
        confirmText="Delete"
        onConfirm={() => {
          setIsDeleteModalOpen(false);
          model.delete();
        }}
        onDismiss={() => setIsDeleteModalOpen(false)}
      />

      {/* ========================================= */}
      {/* COLUMN 1: SIDEBAR (UPLOAD & SEARCH)       */}
      {/* ========================================= */}
      <div className={styles.sidebar}>

        {inputComponent && (
          <div className={styles.graphHeader}>
            {inputComponent}
          </div>
        )}


        {/* Row 2: Search and Infinite Scroll List */}
        <div className={styles.listCard}>
          <h3 className={styles.cardTitle}>
            {listTitle ? (
              <>{listIcon && <Icon name={listIcon} />} {listTitle}</>
            ) : (
              entityName.charAt(0).toUpperCase() + entityName.slice(1)
            )}
          </h3>
          <div style={{ marginBottom: '12px' }}>
            <Input
              type="text"
              placeholder={`Search ${listTitle ? listTitle.toLowerCase() : entityName.match(/[^aeiou]y$/i) ? entityName.slice(0, -1) + 'ies' : entityName + 's'}...`}
              value={state.searchQuery}
              prefix={<Icon name="search" />}
              onChange={(e) => model.setSearchQuery(e.currentTarget.value)}
            />
          </div>

          <div className={styles.scrollArea} onScroll={handleScroll} ref={scrollRef}>
            {state.list.map((item: ListItem) => (
              <div
                key={item.id}
                className={`${styles.listItem} ${state.selected === item.id ? styles.listItemSelected : ''}`}
                onClick={() => model.select(item.id)}
              >
                {item.id}
              </div>
            ))}

            {state.loadingList && (
              <div className={styles.loadingText}><Spinner inline={true} /> {state.list.length === 0 ? 'Loading...' : 'Loading more...'}</div>
            )}
            {!state.loadingList && !state.hasMore && state.list.length > 0 && (
              <div className={styles.loadingText}>No more items.</div>
            )}
            {!state.loadingList && state.list.length === 0 && (
              <div className={styles.loadingText}>No results found.</div>
            )}
            {!state.loadingList && state.hasMore && !isScrollable && (
              <Button
                onClick={(e) => model.fetch()}
                variant="secondary"
                style={{
                  padding:'8px 12px', 
                  margin:'10px 10px', 
                  textAlign: 'center',
                  flex: '1 1 0px',
                  maxHeight: '60px',
                  justifyContent: 'center'
                }}
                icon="search"
                aria-label=''
              >Load more</Button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================= */}
      {/* COLUMN 2: GRAPH AREA & CONTROLS           */}
      {/* ========================================= */}
      <div className={styles.graphColumn}>

        {/* Top Controls: JSON-LD & Delete */}
        {/* {headerComponent && (
          <div className={styles.graphHeader}>
            {viewHeader}
          </div>
        )} */}

        <div className={`${styles.graphHeader} ${!state.showingView ? styles.fullgraphHeader : styles.limited}`}>
            {headerComponent ?? (state.selected ? viewHeader : (unselectedHeader ?? viewHeader))}
        </div>

        {/* The React Flow Canvas */}
        {state.showingView && <div className={styles.canvasContainer}>
          {state.loadingView && (
            <div className={styles.overlay}>
              <Spinner size={32} />
              <span style={{ marginLeft: '12px' }}>{loadingMessage}</span>
            </div>
          )}

          {emptyStateIcon && !state.loadingView && !state.error && !state.selected && (
            <EmptyStateIcon icon={emptyStateIcon} />
          )}

          {!state.loadingView && state.selected && state.showingView && (viewComponent)}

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
        </div>}
      </div>
    </div>
  );
}
