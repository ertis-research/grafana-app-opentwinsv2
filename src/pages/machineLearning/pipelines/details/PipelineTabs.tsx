import React from 'react';
import { ML_PIPELINE_TAB_KEYS, TabKey } from 'app-constants';
import { TabComponent, TabElement, TabManager } from 'pages/TabManager';
import { ThingTabComponents, ThingTabConditions, ThingTabKey, ThingTabLabels } from 'pages/things/details/ThingTabs';
import { WoTThing } from 'types/wot.types';
import type { PipelineDetailsScene } from './PipelineDetailsScene';
import { InferencePipelineTab } from './tabs/InferencePipelineTab';

type PipelineTabKey = TabKey & (typeof ML_PIPELINE_TAB_KEYS)[number];

/**
 * The Thing tabs are shown read-only: they edit through the Things service (they only offer editing
 * when they receive the scene), and pipelines do not have a Thing Description there yet.
 */
const readOnlyThingTabComponents = Object.fromEntries(
  Object.entries(ThingTabComponents).map(([tabKey, renderTab]) => [
    tabKey,
    ((thing, thingState, extendedState) => renderTab(thing, thingState, extendedState, undefined)) as TabComponent,
  ])
) as Record<ThingTabKey, TabComponent>;

const PipelineTabComponents: Record<PipelineTabKey, TabComponent> = {
  ...readOnlyThingTabComponents,
  // Only rendered by PipelineDetailsScene, which passes itself as the scene
  pipeline: (thing, thingState, extendedState, scene) => <InferencePipelineTab scene={scene as unknown as PipelineDetailsScene} />,
};

const PipelineTabConditions: Record<PipelineTabKey, (thing: WoTThing) => boolean> = {
  ...ThingTabConditions,
  pipeline: () => true,
};

const PipelineTabLabels: Record<PipelineTabKey, string> = {
  ...ThingTabLabels,
  pipeline: 'Inference Pipeline',
};

export class PipelineTabsManager extends TabManager {
  public constructor() {
    super(PipelineTabLabels, PipelineTabConditions, PipelineTabComponents);
  }

  public override getTabs = (): TabElement[] => super.getTabs(ML_PIPELINE_TAB_KEYS);
}
