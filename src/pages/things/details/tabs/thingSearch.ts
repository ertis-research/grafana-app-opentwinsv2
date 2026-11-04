import { ComboboxOption } from '@grafana/ui';
import { thingService } from 'services/thingService';

/**
 * Options for the comboboxes that pick registered Things by title or id (link targets, event sources).
 * They are combined with `createCustomValue`, since a target may also be a Thing not registered yet
 * or any other resource.
 */
export const searchThingOptions = async (query: string): Promise<Array<ComboboxOption<string>>> => {
  const page = await thingService.getThingsSummary({ search: query || undefined, pageSize: 20 });
  return page.items.map((item) => ({ value: item.id, label: item.title || item.id, description: item.title ? item.id : undefined }));
};
