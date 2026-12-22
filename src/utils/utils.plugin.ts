import React, { useContext } from 'react';
import { AppRootProps } from '@grafana/data';
import type { JsonData } from '../types/pluginSettings.types';

// This is used to be able to retrieve the root plugin props anywhere inside the app.
export const PluginPropsContext = React.createContext<AppRootProps | null>(null);

export const usePluginProps = () => {
  const pluginProps = useContext(PluginPropsContext);

  return pluginProps;
};

export const usePluginMeta = () => {
  const pluginProps = usePluginProps();

  return pluginProps?.meta;
};

/**
 * Machine Learning is optional: its pages and calls only work when the three ML service URLs of the plugin
 * settings (the ones the `plugin.json` proxy routes use) are all set. All or nothing, since the pipelines
 * need the models, and the models need the deployments.
 */
export const isMachineLearningConfigured = (jsonData: JsonData | undefined | null): boolean =>
  [jsonData?.mlApiUrl, jsonData?.inferencePipelinesApiUrl, jsonData?.bentloyApiUrl].every(
    (url) => typeof url === 'string' && url.trim() !== ''
  );

// Scenes are not React components and cannot call usePluginMeta, so the app shares the settings it received.
let currentPluginJsonData: JsonData | undefined;

/** Remembers the plugin settings for code outside React; called by the root component on every render. */
export const rememberPluginJsonData = (jsonData: JsonData | undefined): void => {
  currentPluginJsonData = jsonData;
};

/** Whether Machine Learning is configured in the plugin settings the app is currently running with. */
export const isMachineLearningConfiguredNow = (): boolean => isMachineLearningConfigured(currentPluginJsonData);
