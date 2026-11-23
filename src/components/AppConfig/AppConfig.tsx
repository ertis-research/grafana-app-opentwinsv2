import React, { useState, ChangeEvent } from 'react';
import { Button, Field, Input, useStyles2, FieldSet, SecretInput } from '@grafana/ui';
import { PluginConfigPageProps, AppPluginMeta, PluginMeta, GrafanaTheme2 } from '@grafana/data';
import { getBackendSrv, locationService } from '@grafana/runtime';
import { css } from '@emotion/css';
import { testIds } from '../testIds';
import { lastValueFrom } from 'rxjs';

type JsonData = {
  apiUrl?: string;
  mlApiUrl?: string;
  inferencePipelinesApiUrl?: string;
  /** Former name of `inferencePipelinesApiUrl`; only read so that saving the form migrates it. */
  opentrackApiUrl?: string;
  bentloyApiUrl?: string;
  isApiKeySet?: boolean;
};

type State = {
  // The URL to reach our custom API.
  apiUrl: string;
  // The URL to reach our Machine Learning API.
  mlApiUrl: string;
  // The URL to reach the Inference Pipelines API (service root, without `/api/v1`).
  inferencePipelinesApiUrl: string;
  bentloyApiUrl: string;
  // Tells us if the API key secret is set.
  // Set to `true` ONLY if it has already been set and haven't been changed.
  // (We unfortunately need an auxiliray variable for this, as `secureJsonData` is never exposed to the browser after it is set)
  isApiKeySet: boolean;
  // An secret key for our custom API.
  apiKey: string;
};

export interface AppConfigProps extends PluginConfigPageProps<AppPluginMeta<JsonData>> {}

const AppConfig = ({ plugin }: AppConfigProps) => {
  const s = useStyles2(getStyles);
  const { enabled, pinned, jsonData } = plugin.meta;
  const [state, setState] = useState<State>({
    apiUrl: jsonData?.apiUrl || '',
    mlApiUrl: jsonData?.mlApiUrl || '',
    inferencePipelinesApiUrl: jsonData?.inferencePipelinesApiUrl || jsonData?.opentrackApiUrl || '',
    apiKey: '',
    bentloyApiUrl: jsonData?.bentloyApiUrl || '',
    isApiKeySet: Boolean(jsonData?.isApiKeySet),
  });

  const isSubmitDisabled = Boolean(!state.apiUrl || !state.mlApiUrl || !state.inferencePipelinesApiUrl || (!state.isApiKeySet && !state.apiKey));

  const onResetApiKey = () =>
    setState({
      ...state,
      apiKey: '',
      isApiKeySet: false,
    });

  const onChangeApiKey = (event: ChangeEvent<HTMLInputElement>) => {
    setState({
      ...state,
      apiKey: event.target.value.trim(),
    });
  };

  const onChangeApiUrl = (event: ChangeEvent<HTMLInputElement>) => {
    setState({
      ...state,
      apiUrl: event.target.value.trim(),
    });
  };

  const onChangeMlApiUrl = (event: ChangeEvent<HTMLInputElement>) => {
    setState({
      ...state,
      mlApiUrl: event.target.value.trim(),
    });
  };

  const onChangeInferencePipelinesApiUrl = (event: ChangeEvent<HTMLInputElement>) => {
    setState({
      ...state,
      inferencePipelinesApiUrl: event.target.value.trim(),
    });
  };

  const onChangeBentloyApiUrl = (event: ChangeEvent<HTMLInputElement>) => {
    setState({
      ...state,
      bentloyApiUrl: event.target.value.trim(),
    });
  };

  const onSubmit = () => {
    updatePluginAndReload(plugin.meta.id, {
      enabled,
      pinned,
      jsonData: {
        apiUrl: state.apiUrl,
        mlApiUrl: state.mlApiUrl,
        inferencePipelinesApiUrl: state.inferencePipelinesApiUrl,
        bentloyApiUrl: state.bentloyApiUrl,
        isApiKeySet: true,
      },
      // This cannot be queried later by the frontend.
      // We don't want to override it in case it was set previously and left untouched now.
      secureJsonData: state.isApiKeySet
        ? undefined
        : {
            apiKey: state.apiKey,
          },
    });
  };

  return (
    <form onSubmit={onSubmit}>
      <FieldSet label="API Settings" className={s.marginTopXl}>
        {/* API Key */}
        <Field label="API Key" description="A secret key for authenticating to our custom API">
          <SecretInput
            width={60}
            data-testid={testIds.appConfig.apiKey}
            id="api-key"
            value={state?.apiKey}
            isConfigured={state.isApiKeySet}
            placeholder={'Your secret API key'}
            onChange={onChangeApiKey}
            onReset={onResetApiKey}
          />
        </Field>

        {/* API Url */}
        <Field label="API Url" description="" className={s.marginTop}>
          <Input
            width={60}
            id="api-url"
            data-testid={testIds.appConfig.apiUrl}
            label={`API Url`}
            value={state?.apiUrl}
            placeholder={`E.g.: http://mywebsite.com/api/v1`}
            onChange={onChangeApiUrl}
          />
        </Field>

        {/* ML API Url */}
        <Field label="kMLOps API Url" description="" className={s.marginTop}>
          <Input
            width={60}
            id="ml-api-url"
            label={`ML API Url`}
            value={state?.mlApiUrl}
            placeholder={`E.g.: http://ml-service.com/api`}
            onChange={onChangeMlApiUrl}
          />
        </Field>

        {/* Inference Pipelines API Url */}
        <Field
          label="Inference Pipelines API Url"
          description="Root URL of the service, without a path: the plugin adds /api/v1/automations itself."
          className={s.marginTop}
        >
          <Input
            width={60}
            id="inference-pipelines-api-url"
            label={`Inference Pipelines API Url`}
            value={state?.inferencePipelinesApiUrl}
            placeholder={`E.g.: http://inference-pipelines-service:8000`}
            onChange={onChangeInferencePipelinesApiUrl}
          />
        </Field>

        <Field label="Bentloy API Url" description="" className={s.marginTop}>
          <Input
            width={60}
            id="bentloy-api-url"
            label={`Bentloy API Url`}
            value={state?.bentloyApiUrl}
            placeholder={`E.g.: http://bentloy-service.com/api`}
            onChange={onChangeBentloyApiUrl}
          />
        </Field>

        <div className={s.marginTop}>
          <Button type="submit" data-testid={testIds.appConfig.submit} disabled={isSubmitDisabled}>
            Save API settings
          </Button>
        </div>
      </FieldSet>
    </form>
  );
};

export default AppConfig;

const getStyles = (theme: GrafanaTheme2) => ({
  colorWeak: css`
    color: ${theme.colors.text.secondary};
  `,
  marginTop: css`
    margin-top: ${theme.spacing(3)};
  `,
  marginTopXl: css`
    margin-top: ${theme.spacing(6)};
  `,
});

const updatePluginAndReload = async (pluginId: string, data: Partial<PluginMeta<JsonData>>) => {
  try {
    await updatePlugin(pluginId, data);

    // Reloading the page as the changes made here wouldn't be propagated to the actual plugin otherwise.
    // This is not ideal, however unfortunately currently there is no supported way for updating the plugin state.
    locationService.reload();
  } catch (e) {
    console.error('Error while updating the plugin', e);
  }
};

const updatePlugin = async (pluginId: string, data: Partial<PluginMeta>) => {
  const response = getBackendSrv().fetch({
    url: `/api/plugins/${pluginId}/settings`,
    method: 'POST',
    data,
  });

  const dataResponse = await lastValueFrom(response);

  return dataResponse.data;
};
