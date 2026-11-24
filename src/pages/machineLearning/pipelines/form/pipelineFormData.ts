import { useCallback, useEffect, useRef, useState } from 'react';
import { ComboboxOption } from '@grafana/ui';
import { bentloyModelName, bentloyService, type DeployedModel } from 'services/bentloyService';
import { mlService, type Run } from 'services/mlServices';
import { versionNumber } from 'pages/machineLearning/models/list/modelLifecycle';
import { thingService } from 'services/thingService';
import { describeApiError } from 'services/baseClient';

/*
 * Data behind the selectors of the pipeline form: deployed models, Thing search and Thing properties.
 */

/** Things listed by the Thing selector for the text typed in it; the search runs in the Things service. */
const THING_SEARCH_PAGE_SIZE = 50;
/**
 * The pipeline worker passes property values to the model as they are, and the model preprocessing
 * converts them by the type of each input. Single values fit any input type; objects and arrays do not
 * fit a table cell, so they are not offered.
 */
const SCALAR_PROPERTY_TYPES = ['number', 'integer', 'boolean', 'string'];

/**
 * One option per deployment name (the value Bentloy is called with). The description says which model
 * (experiment) and version (run) it serves, so same-looking deployments of different models can be told apart.
 * Without runs, or when the deployment does not record its run, the description degrades to what is known.
 */
export function buildDeployedModelOptions(
  deployments: DeployedModel[],
  runsByExperiment: Record<string, Run[]> = {}
): Array<ComboboxOption<string>> {
  const optionsByName = new Map<string, ComboboxOption<string> & { sortKey: string }>();
  for (const deployment of deployments) {
    const name = bentloyModelName(deployment);
    // Names must stay unique: the first deployment with a name provides the description
    if (optionsByName.has(name)) {
      continue;
    }
    const experimentName = deployment.experimentName || undefined;
    const version = experimentName && deployment.runId ? versionNumber(runsByExperiment[experimentName] ?? [], deployment.runId) : undefined;
    const description = [experimentName, version !== undefined ? `Version ${version}` : undefined].filter(Boolean).join(' · ') || undefined;
    optionsByName.set(name, {
      label: name,
      value: name,
      description,
      sortKey: `${experimentName ?? ''}\u0000${String(version ?? 0).padStart(8, '0')}\u0000${name}`,
    });
  }
  return [...optionsByName.values()]
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ sortKey, ...option }) => option);
}

/** Deployed models offered by the model selector. */
export function useDeployedModelOptions() {
  const [modelOptions, setModelOptions] = useState<Array<ComboboxOption<string>>>([]);
  const [modelsError, setModelsError] = useState<string>();

  useEffect(() => {
    let isMounted = true;
    bentloyService
      .getAllModels()
      .then((models) => {
        // Only deployed models: the backend rejects pipelines whose model Bentloy does not serve
        const deployedModels = models.deployed?.items ?? [];
        if (!isMounted) {
          return;
        }
        // Names first so the select is usable at once; versions are added when the runs arrive
        setModelOptions(buildDeployedModelOptions(deployedModels));
        const experimentNames = [...new Set(deployedModels.map((model) => model.experimentName).filter((name): name is string => !!name))];
        // A failed fetch only leaves that model without version (e.g. its experiment was deleted): the select
        // must not depend on it, so no error toast either
        return Promise.all(
          experimentNames.map((experimentName) =>
            mlService.getAllRuns(experimentName, false).then(
              (runs): [string, Run[]] => [experimentName, runs],
              (): [string, Run[]] => [experimentName, []]
            )
          )
        ).then((entries) => {
          if (isMounted) {
            setModelOptions(buildDeployedModelOptions(deployedModels, Object.fromEntries(entries)));
          }
        });
      })
      .catch((error) => {
        if (isMounted) {
          setModelsError(describeApiError(error, 'Could not load the deployed models.'));
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  return { modelOptions, modelsError };
}

/** Searches the Things by the text typed in the selector, so every Thing can be found and not only a first page. */
export function useThingSearch() {
  const [thingSearchError, setThingSearchError] = useState<string>();
  const searchThings = useCallback(async (searchText: string): Promise<Array<ComboboxOption<string>>> => {
    try {
      const { items } = await thingService.getThingsSummary(
        { page: 1, pageSize: THING_SEARCH_PAGE_SIZE, search: searchText || undefined },
        undefined,
        false
      );
      setThingSearchError(undefined);
      return items.map((thing) => ({ label: thing.title || thing.id, value: thing.id, description: thing.title ? thing.id : undefined }));
    } catch (error) {
      setThingSearchError(describeApiError(error, 'Could not search the Things.'));
      return [];
    }
  }, []);
  return { searchThings, thingSearchError };
}

export interface ThingPropertiesLoad {
  options: Array<ComboboxOption<string>>;
  isLoading: boolean;
  error?: string;
}

/**
 * Single-value properties declared in the Thing Description of each selected Thing, loaded once per Thing.
 * Returns the load of a Thing: a selected Thing without a result yet is still loading.
 */
export function useThingPropertyOptions(thingIds: string[]): (thingId: string) => ThingPropertiesLoad {
  const [propertiesByThing, setPropertiesByThing] = useState<Record<string, ThingPropertiesLoad>>({});
  const requestedThingIds = useRef(new Set<string>());
  // Separate from the loading effect: a pending load must still land when other Things are selected meanwhile
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  // Joined so that the effect only reruns when the selected Things change
  const thingIdsKey = [...new Set(thingIds.filter(Boolean))].join('\n');

  useEffect(() => {
    const thingIdsToLoad = thingIdsKey.split('\n').filter((thingId) => thingId && !requestedThingIds.current.has(thingId));
    thingIdsToLoad.forEach((thingId) => {
      requestedThingIds.current.add(thingId);
      thingService
        .getThingById(thingId, { showErrorAlert: false })
        .then(
          (thingDescription): ThingPropertiesLoad => ({ options: scalarPropertyOptions(thingDescription?.properties ?? {}), isLoading: false }),
          (error): ThingPropertiesLoad => ({ options: [], isLoading: false, error: describeApiError(error, 'Could not load its properties.') })
        )
        .then((load) => {
          if (isMounted.current) {
            setPropertiesByThing((previous) => ({ ...previous, [thingId]: load }));
          }
        });
    });
  }, [thingIdsKey]);

  return (thingId: string) => propertiesByThing[thingId] ?? { options: [], isLoading: true };
}

const scalarPropertyOptions = (properties: Record<string, any>): Array<ComboboxOption<string>> =>
  Object.entries(properties)
    .filter(([, property]) => !property?.type || SCALAR_PROPERTY_TYPES.includes(property.type))
    .map(([propertyName, property]) => ({
      label: property?.title && property.title !== propertyName ? `${property.title} (${propertyName})` : propertyName,
      value: propertyName,
      description: [property?.type, property?.description].filter(Boolean).join(' · ') || undefined,
    }));
