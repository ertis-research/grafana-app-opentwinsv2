import { useCallback, useState } from 'react';
import { describeApiError } from 'services/baseClient';
import { getOpenTwinsPermissions } from 'utils/utils.permissions';
import type { ThingDetailsScene } from '../ThingDetailsScene';

/**
 * Runs an edit of the Thing against the Things service (add a link, remove a subscription...) and
 * then reloads its Thing Description, so every tab shows what the service actually stored.
 */
export function useThingEdit(scene: ThingDetailsScene | undefined) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>();

  /** Resolves to whether the edit succeeded; on failure the message is left in `error`. */
  const runEdit = useCallback(
    async (edit: () => Promise<unknown>, failureMessage: string): Promise<boolean> => {
      setIsSaving(true);
      setError(undefined);
      try {
        await edit();
      } catch (e) {
        setError(describeApiError(e, failureMessage));
        setIsSaving(false);
        return false;
      }
      try {
        await scene?.reloadThing();
      } catch (e) {
        setError(describeApiError(e, 'The change was saved, but the Thing could not be reloaded. Refresh the page to see it.'));
      }
      setIsSaving(false);
      return true;
    },
    [scene]
  );

  const clearError = useCallback(() => setError(undefined), []);

  // Editable only inside a details scene, and only for users whose role lets them save (Editor or Admin)
  const canEdit = !!scene && getOpenTwinsPermissions().canEdit;

  return { runEdit, isSaving, error, clearError, canEdit };
}
