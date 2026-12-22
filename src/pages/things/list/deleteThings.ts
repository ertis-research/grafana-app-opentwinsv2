import { isNotFound } from 'services/baseClient';
import { inferencePipelinesService } from 'services/inferencePipelinesService';
import { thingService } from 'services/thingService';
import { isPipelineThing, isPipelineThingId } from 'pages/machineLearning/pipelines/pipelineThing';
import { isMachineLearningConfiguredNow } from 'utils/utils.plugin';
import type { WoTThing } from 'types/wot.types';

/**
 * Whether deleting `thingId` goes through the pipelines API. The Thing is known when it is on the current page,
 * and must then look like a pipeline in full; a selection can span pages, and then only the id is known.
 */
export const isPipelineToDelete = (thingId: string, thingsOnPage: Array<Pick<WoTThing, 'id' | '@type'>>): boolean => {
  const thingOnPage = thingsOnPage.find((thing) => thing.id === thingId);
  return thingOnPage ? isPipelineThing(thingOnPage) : isPipelineThingId(thingId);
};

/**
 * Deletes a Thing of the Things list. A pipeline also has a CronJob and a database row, so it goes through the
 * pipelines API; if that does not know it (404, e.g. its row is gone but its Thing was left behind), the Thing
 * is deleted from the Things service. Without Machine Learning configured the pipelines API is unreachable, so
 * the Thing is deleted directly.
 */
export async function deleteThingOrPipeline(
  thingId: string,
  isPipeline: boolean,
  isMachineLearningAvailable: boolean = isMachineLearningConfiguredNow()
): Promise<void> {
  if (!isPipeline || !isMachineLearningAvailable) {
    await thingService.deleteThing(thingId);
    return;
  }
  try {
    await inferencePipelinesService.deletePipeline(thingId);
  } catch (error) {
    if (!isNotFound(error)) {
      throw error;
    }
    await thingService.deleteThing(thingId);
  }
}
