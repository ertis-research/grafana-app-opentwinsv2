import React, { useEffect, useState } from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { Alert, Button, ConfirmModal, Icon, IconButton, useStyles2 } from '@grafana/ui';
import { thingKeyFromReference } from 'components/Graph/thingDescription/thingDescriptionParser';
import { thingOverviewUrl } from 'utils/utils.routing';
import { WoTLink, WoTThing } from 'types/wot.types';
import { thingService } from 'services/thingService';
import type { ThingDetailsScene } from '../ThingDetailsScene';
import { useThingEdit } from './useThingEdit';
import { TabEmptyState, TabHeader } from './TabLayout';
import { LinkFormModal, THING_DESCRIPTION_TYPE } from './LinkFormModal';



/** Links are addressed by `rel` + `href` in the Things service, so one without `rel` cannot be edited. */
const isAddressable = (link: WoTLink): link is WoTLink & { rel: string } => !!link.rel;

/** Links without a content type are taken as Thing links too: that is how twins and the editor write them. */
const linksToThing = (link: WoTLink) => !link.type || link.type === THING_DESCRIPTION_TYPE;

/**
 * Titles of the linked Things, by id: `null` when the target is not a registered Thing (e.g. it was
 * deleted), absent while loading. Lets each relation show a name instead of a bare URN.
 */
function useLinkedThingTitles(links: WoTLink[]): Record<string, string | null> {
  const [titles, setTitles] = useState<Record<string, string | null>>({});
  const thingIds = [...new Set(links.filter(linksToThing).map((link) => thingKeyFromReference(link.href)))].sort().join('\n');

  useEffect(() => {
    let isCurrent = true;
    const ids = thingIds ? thingIds.split('\n') : [];
    Promise.allSettled(ids.map((id) => thingService.getThingById(id))).then((results) => {
      if (isCurrent) {
        setTitles(Object.fromEntries(ids.map((id, i) => {
          const result = results[i];
          return [id, result.status === 'fulfilled' ? result.value?.title || id : null];
        })));
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [thingIds]);

  return titles;
}


export const RelationsTab: React.FC<{ thing: WoTThing; scene?: ThingDetailsScene }> = ({ thing, scene }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const { runEdit, isSaving, error, clearError, canEdit } = useThingEdit(scene);
  // `null` opens the form for a new link
  const [editedLink, setEditedLink] = useState<WoTLink | null>();
  const [linkToDelete, setLinkToDelete] = useState<WoTLink & { rel: string }>();
  const links = thing.links ?? [];
  const linkedThingTitles = useLinkedThingTitles(links);

  const closeForm = () => {
    setEditedLink(undefined);
    clearError();
  };

  const saveLink = async (link: WoTLink) => {
    const saved = await runEdit(
      () => (editedLink && isAddressable(editedLink) ? thingService.updateThingLink(thing.id, editedLink, link) : thingService.addThingLinks(thing.id, [link])),
      'Could not save the link.'
    );
    if (saved) {
      setEditedLink(undefined);
    }
  };

  const deleteLink = async () => {
    const link = linkToDelete!;
    setLinkToDelete(undefined);
    await runEdit(() => thingService.deleteThingLink(thing.id, link), `Could not delete the link "${link.rel}".`);
  };

  return (
    <>
      <TabHeader
        icon="link"
        title="Relations"
        subtitle="WoT links from this Thing to other Things or resources."
        count={links.length}
        actions={canEdit && links.length > 0 && <Button icon="plus" size="sm" onClick={() => setEditedLink(null)}>Add link</Button>}
      />
      {error && editedLink === undefined && <Alert severity="error" title="Error" onRemove={clearError}>{error}</Alert>}

      {links.length === 0 ? (
        <TabEmptyState
          icon="link"
          title="No relations yet"
          message="Links relate this Thing to others (e.g. a pump that feeds a tank). Twins use them to build their graph."
          action={canEdit && <Button icon="plus" onClick={() => setEditedLink(null)}>Add the first link</Button>}
        />
      ) : (
        <div className={styles.innerScroll}>
          <div className={styles.relationList}>
            {links.map((link, index) => {
              const thingId = linksToThing(link) ? thingKeyFromReference(link.href) : undefined;
              const title = thingId ? linkedThingTitles[thingId] : undefined;
              // `null`: checked and not registered, so its page would only say "Thing Not Found"
              const isRegisteredThing = !!thingId && title !== null;
              const isWebResource = /^https?:\/\//.test(link.href);
              const targetUrl = isRegisteredThing ? thingOverviewUrl(thingId) : isWebResource ? link.href : undefined;
              const detail = !thingId ? link.type ?? 'External resource' : title === null ? 'Not a registered Thing' : link.href;
              const target = (
                <>
                  <Icon name={thingId ? 'cube' : 'globe'} className={styles.relationTargetIcon} />
                  <span className={styles.relationTargetText}>
                    <span className={styles.relationTargetTitle}>{title || thingId || link.href}</span>
                    <span className={styles.relationTargetId} title={link.href}>{detail}</span>
                  </span>
                  {targetUrl && <Icon name="external-link-alt" size="sm" className={`${styles.relationOpenIcon} relation-open-icon`} />}
                </>
              );
              return (
                <div key={`${link.rel}|${link.href}|${index}`} className={styles.relationRow}>
                  <span className={styles.relationRel} title={link.rel}>{link.rel || 'no rel'}</span>
                  <Icon name="arrow-right" className={styles.relationArrow} />
                  {targetUrl ? (
                    <a
                      className={styles.relationTarget}
                      href={targetUrl}
                      target="_blank"
                      rel="noreferrer"
                      title={isRegisteredThing ? 'Open the overview of this Thing in a new tab' : 'Open the resource in a new tab'}
                    >
                      {target}
                    </a>
                  ) : (
                    <span className={styles.relationTarget}>{target}</span>
                  )}
                  {canEdit && (
                    <span className={styles.relationActions}>
                      <IconButton
                        name="pen"
                        tooltip={isAddressable(link) ? 'Edit link' : 'Links without rel cannot be edited'}
                        disabled={!isAddressable(link) || isSaving}
                        onClick={() => setEditedLink(link)}
                      />
                      <IconButton
                        name="trash-alt"
                        tooltip={isAddressable(link) ? 'Delete link' : 'Links without rel cannot be deleted'}
                        disabled={!isAddressable(link) || isSaving}
                        onClick={() => isAddressable(link) && setLinkToDelete(link)}
                      />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {editedLink !== undefined && (
        <LinkFormModal initial={editedLink ?? undefined} isSaving={isSaving} error={error} onSave={saveLink} onDismiss={closeForm} />
      )}
      <ConfirmModal
        isOpen={!!linkToDelete}
        title="Delete link"
        body={`Delete the link "${linkToDelete?.rel}" to ${linkToDelete?.href}? Twins that use this relation are updated too.`}
        confirmText="Delete"
        onConfirm={deleteLink}
        onDismiss={() => setLinkToDelete(undefined)}
      />
    </>
  );
};
