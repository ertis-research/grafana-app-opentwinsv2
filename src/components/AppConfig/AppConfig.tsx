import React, { useState, ChangeEvent, FormEvent } from 'react';
import { Alert, Button, Field, Icon, IconName, Input, Spinner, useStyles2 } from '@grafana/ui';
import { PluginConfigPageProps, AppPluginMeta, PluginMeta, GrafanaTheme2 } from '@grafana/data';
import { getBackendSrv } from '@grafana/runtime';
import { css } from '@emotion/css';
import { lastValueFrom } from 'rxjs';
import { testIds } from '../testIds';
import { FormSection } from '../forms/FormSection';
import { describeApiError } from '../../services/baseClient';
import { getOpenTwinsPermissions } from '../../utils/utils.permissions';

/** Non-sensitive plugin settings saved in Grafana. Each URL is read by a route of `plugin.json` (the plugin proxy). */
type JsonData = {
  apiUrl?: string;
  mlApiUrl?: string;
  inferencePipelinesApiUrl?: string;
  /** Former name of `inferencePipelinesApiUrl`; only read so that saving the form migrates it. */
  opentrackApiUrl?: string;
  bentloyApiUrl?: string;
};

/** Settings key of each service URL; it is also the key of its connection status. */
type ServiceUrlKey = 'apiUrl' | 'mlApiUrl' | 'inferencePipelinesApiUrl' | 'bentloyApiUrl';

type ServiceUrls = Record<ServiceUrlKey, string>;

/** Result of probing one service through the plugin proxy. */
type ConnectionStatus =
  | { kind: 'untested' }
  | { kind: 'testing' }
  | { kind: 'connected' }
  /** The service answered with a 4xx: it is up, but the probe path or its auth was not accepted. */
  | { kind: 'reachable'; httpStatus: number }
  /** 5xx (a 502 from the proxy means that Grafana could not reach the service) or no response at all. */
  | { kind: 'unreachable'; detail: string };

interface ServiceDefinition {
  key: ServiceUrlKey;
  label: string;
  /** Proxy route of `plugin.json` that forwards to this service. */
  proxyRoute: string;
  required: boolean;
  /** Example path the plugin appends to the URL, shown in the preview line. */
  previewPath: string;
  /** Cheap read-only request that shows whether the service answers. */
  probe: { method: 'GET' | 'POST'; path: string; data?: unknown };
}

const SERVICES: Record<ServiceUrlKey, ServiceDefinition> = {
  apiUrl: {
    key: 'apiUrl',
    label: 'OpenTwins API',
    proxyRoute: 'api',
    required: true,
    previewPath: '/twins',
    probe: { method: 'GET', path: '/things/things' },
  },
  mlApiUrl: {
    key: 'mlApiUrl',
    label: 'kMLOps API',
    proxyRoute: 'ml-api',
    required: false,
    previewPath: '/api/core',
    // The Grafana proxy does not forward the bare service root (`ml-api/*` needs a path), so the probe uses the
    // lightest endpoint the plugin itself relies on
    probe: { method: 'GET', path: '/api/mlops/experiments?page=1&page_size=1' },
  },
  inferencePipelinesApiUrl: {
    key: 'inferencePipelinesApiUrl',
    label: 'Inference Pipelines API',
    proxyRoute: 'inference-pipelines-api',
    required: false,
    previewPath: '/api/v1/pipelines',
    probe: { method: 'GET', path: '/api/v1/pipelines' },
  },
  bentloyApiUrl: {
    key: 'bentloyApiUrl',
    label: 'Bentloy API',
    proxyRoute: 'bentloy-api',
    required: false,
    previewPath: '/list_models',
    // `list_models` is a POST in Bentloy, but it only reads.
    probe: { method: 'POST', path: '/list_models', data: { page: 1, page_size: 1 } },
  },
};

const SERVICE_KEYS = Object.keys(SERVICES) as ServiceUrlKey[];

const UNTESTED: ConnectionStatus = { kind: 'untested' };

const INITIAL_STATUSES: Record<ServiceUrlKey, ConnectionStatus> = {
  apiUrl: UNTESTED,
  mlApiUrl: UNTESTED,
  inferencePipelinesApiUrl: UNTESTED,
  bentloyApiUrl: UNTESTED,
};

/**
 * Trims a service URL and removes every trailing slash. The services append paths that start with `/`, so a stored
 * trailing slash would produce `//things`.
 */
export function normalizeServiceUrl(value: string | undefined): string {
  return (value ?? '').trim().replace(/\/+$/, '');
}

const hasHttpScheme = (url: string): boolean => /^https?:\/\//i.test(url);

/** Error message of a service URL, or `undefined` when it is valid. */
function validateServiceUrl(service: ServiceDefinition, url: string): string | undefined {
  if (!url.trim()) {
    return service.required ? 'This URL is required.' : undefined;
  }
  return hasHttpScheme(url.trim()) ? undefined : 'The URL must start with http:// or https://.';
}

export interface AppConfigProps extends PluginConfigPageProps<AppPluginMeta<JsonData>> {}

const AppConfig = ({ plugin }: AppConfigProps) => {
  const s = useStyles2(getStyles);
  const { canConfigure } = getOpenTwinsPermissions();
  const { enabled, pinned, jsonData } = plugin.meta;
  const [urls, setUrls] = useState<ServiceUrls>({
    apiUrl: normalizeServiceUrl(jsonData?.apiUrl),
    mlApiUrl: normalizeServiceUrl(jsonData?.mlApiUrl),
    inferencePipelinesApiUrl: normalizeServiceUrl(jsonData?.inferencePipelinesApiUrl || jsonData?.opentrackApiUrl),
    bentloyApiUrl: normalizeServiceUrl(jsonData?.bentloyApiUrl),
  });
  const [statuses, setStatuses] = useState<Record<ServiceUrlKey, ConnectionStatus>>(INITIAL_STATUSES);
  const [isBusy, setIsBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | undefined>();
  /** Labels of the services that failed in the last run, or `undefined` while there is no finished run to summarize. */
  const [failedServices, setFailedServices] = useState<string[] | undefined>();

  const errors: Record<ServiceUrlKey, string | undefined> = {
    apiUrl: validateServiceUrl(SERVICES.apiUrl, urls.apiUrl),
    mlApiUrl: validateServiceUrl(SERVICES.mlApiUrl, urls.mlApiUrl),
    inferencePipelinesApiUrl: validateServiceUrl(SERVICES.inferencePipelinesApiUrl, urls.inferencePipelinesApiUrl),
    bentloyApiUrl: validateServiceUrl(SERVICES.bentloyApiUrl, urls.bentloyApiUrl),
  };
  const hasErrors = SERVICE_KEYS.some((key) => errors[key] !== undefined);
  const areActionsDisabled = hasErrors || isBusy;

  const onChangeServiceUrl = (key: ServiceUrlKey) => (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setUrls((previous) => ({ ...previous, [key]: value }));
    // The previous result belongs to the old URL
    setStatuses((previous) => ({ ...previous, [key]: UNTESTED }));
    setFailedServices(undefined);
    setSaveError(undefined);
  };

  /**
   * Saves and then probes. The plugin has no backend and the Grafana proxy only knows the saved URLs, so testing from
   * the browser before saving would give false CORS / internal-host errors.
   */
  const saveAndTestConnections = async (event: FormEvent) => {
    event.preventDefault();
    if (areActionsDisabled) {
      return;
    }
    const normalizedUrls = Object.fromEntries(SERVICE_KEYS.map((key) => [key, normalizeServiceUrl(urls[key])])) as ServiceUrls;
    setIsBusy(true);
    setSaveError(undefined);
    setFailedServices(undefined);
    setStatuses(INITIAL_STATUSES);
    setUrls(normalizedUrls);

    try {
      await updatePlugin(plugin.meta.id, { enabled, pinned, jsonData: normalizedUrls });
    } catch (error) {
      setSaveError(describeApiError(error, 'Could not save the configuration.'));
      setIsBusy(false);
      return;
    }

    // Bentloy is optional: probe only what is configured
    const keysToProbe = SERVICE_KEYS.filter((key) => normalizedUrls[key] !== '');
    setStatuses((previous) => {
      const next = { ...previous };
      keysToProbe.forEach((key) => (next[key] = { kind: 'testing' }));
      return next;
    });
    const results = await Promise.allSettled(keysToProbe.map((key) => probeService(plugin.meta.id, SERVICES[key])));
    const finalStatuses = { ...INITIAL_STATUSES };
    results.forEach((result, index) => {
      finalStatuses[keysToProbe[index]] =
        result.status === 'fulfilled' ? result.value : { kind: 'unreachable', detail: describeApiError(result.reason, 'Unknown error') };
    });
    setStatuses(finalStatuses);
    setFailedServices(keysToProbe.filter((key) => finalStatuses[key].kind === 'unreachable').map((key) => SERVICES[key].label));
    setIsBusy(false);
  };

  const renderServiceField = (key: ServiceUrlKey, fieldProps: { inputId: string; testId: string; placeholder: string; description: React.ReactNode }) => {
    const service = SERVICES[key];
    const normalizedUrl = normalizeServiceUrl(urls[key]);
    const error = errors[key];
    return (
      <div className={s.serviceField}>
        <Field
          className={s.fieldTight}
          label={service.required ? `${service.label} URL` : `${service.label} URL (optional)`}
          description={fieldProps.description}
          required={service.required}
          invalid={Boolean(error)}
          error={error}
        >
          <Input
            width={60}
            id={fieldProps.inputId}
            data-testid={fieldProps.testId}
            value={urls[key]}
            placeholder={fieldProps.placeholder}
            onChange={onChangeServiceUrl(key)}
          />
        </Field>
        {normalizedUrl && !error && (
          <div className={s.preview}>
            Requests will go to: {normalizedUrl}
            {service.previewPath}
          </div>
        )}
        <ConnectionStatusLine status={statuses[key]} />
      </div>
    );
  };

  return (
    <form onSubmit={saveAndTestConnections} className={s.form}>
      {!canConfigure && (
        <Alert severity="info" title="Read-only configuration">
          Only users with the Admin role can change the plugin configuration.
        </Alert>
      )}
      <p className={s.intro}>
        Tell the plugin where each OpenTwins service is running. It reaches them through the Grafana proxy, so the URLs only need to be
        reachable from the Grafana server.
      </p>

      <div className={s.sections}>
        <FormSection
          step={1}
          title="OpenTwins API"
          description="The gateway that exposes Twins, Things, ontologies and connections."
        >
          {renderServiceField('apiUrl', {
            inputId: 'api-url',
            testId: testIds.appConfig.apiUrl,
            placeholder: 'http://opentwins-api:8080',
            description: 'Base URL of the API gateway, including any path prefix it is served under. The plugin adds paths such as /twins and /things.',
          })}
        </FormSection>

        <FormSection
          step={2}
          title="Machine Learning (optional)"
          description="Only needed to use the Models and Inference Pipelines pages. Leave these empty if you do not use machine learning."
        >
          {renderServiceField('mlApiUrl', {
            inputId: 'ml-api-url',
            testId: testIds.appConfig.mlApiUrl,
            placeholder: 'http://kmlops:8000',
            description: 'Root of the service, without /api. The plugin adds /api/core and /api/mlops.',
          })}
          {renderServiceField('bentloyApiUrl', {
            inputId: 'bentloy-api-url',
            testId: testIds.appConfig.bentloyApiUrl,
            placeholder: 'http://bentloy:8000',
            description: 'Root of the model deployment service. The plugin adds /predict, /list_models and similar paths.',
          })}
          {renderServiceField('inferencePipelinesApiUrl', {
            inputId: 'inference-pipelines-api-url',
            testId: testIds.appConfig.inferencePipelinesApiUrl,
            placeholder: 'http://inference-pipelines:8000',
            description:
              'Root of the service that runs pipelines connecting Things with deployed models, without /api/v1. The plugin adds /api/v1/pipelines.',
          })}
        </FormSection>
      </div>

      {saveError && (
        <Alert severity="error" title="The configuration could not be saved">
          {saveError}
        </Alert>
      )}
      {failedServices && failedServices.length === 0 && (
        <Alert severity="success" title="All services are reachable. Configuration saved." />
      )}
      {failedServices && failedServices.length > 0 && (
        <Alert severity="warning" title={`Configuration saved, but ${failedServices.length} service(s) could not be reached`}>
          {failedServices.join(', ')}
        </Alert>
      )}

      {canConfigure && (
        <div className={s.footer}>
          <Button type="submit" variant="primary" icon="save" data-testid={testIds.appConfig.submit} disabled={areActionsDisabled}>
            Save configuration
          </Button>
        </div>
      )}
    </form>
  );
};

export default AppConfig;

/** Status next to a service field; renders nothing while the service is untested. */
const ConnectionStatusLine = ({ status }: { status: ConnectionStatus }) => {
  const s = useStyles2(getStyles);
  if (status.kind === 'untested') {
    return null;
  }
  if (status.kind === 'testing') {
    return (
      <div className={s.status}>
        <Spinner inline /> Testing…
      </div>
    );
  }
  const presentation: Record<'connected' | 'reachable' | 'unreachable', { icon: IconName; className: string; text: string }> = {
    connected: { icon: 'check-circle', className: s.statusSuccess, text: 'Connected' },
    reachable: {
      icon: 'exclamation-triangle',
      className: s.statusWarning,
      text: `Reachable, but responded ${status.kind === 'reachable' ? status.httpStatus : ''}`,
    },
    unreachable: {
      icon: 'times-circle',
      className: s.statusError,
      text: `Could not reach the service${status.kind === 'unreachable' && status.detail ? ` (${status.detail})` : ''}`,
    },
  };
  const { icon, className, text } = presentation[status.kind];
  return (
    <div className={`${s.status} ${className}`}>
      <Icon name={icon} /> {text}
    </div>
  );
};

/**
 * Probes a service through the plugin proxy. A 4xx still proves the service is up; only 5xx (a 502 means that Grafana
 * could not reach it) or a missing response count as unreachable.
 */
async function probeService(pluginId: string, service: ServiceDefinition): Promise<ConnectionStatus> {
  try {
    await lastValueFrom(
      getBackendSrv().fetch({
        url: `/api/plugin-proxy/${pluginId}/${service.proxyRoute}${service.probe.path}`,
        method: service.probe.method,
        data: service.probe.data,
        // The result is shown next to the field; Grafana's global toast would duplicate it
        showErrorAlert: false,
      })
    );
    return { kind: 'connected' };
  } catch (error) {
    const httpStatus = (error as { status?: number } | undefined)?.status;
    if (typeof httpStatus === 'number' && httpStatus >= 400 && httpStatus < 500) {
      return { kind: 'reachable', httpStatus };
    }
    const reason = describeApiError(error, 'no response');
    return { kind: 'unreachable', detail: httpStatus ? `${httpStatus}: ${reason}` : reason };
  }
}

const updatePlugin = async (pluginId: string, data: Partial<PluginMeta<JsonData>>) => {
  const response = getBackendSrv().fetch({
    url: `/api/plugins/${pluginId}/settings`,
    method: 'POST',
    data,
  });

  const dataResponse = await lastValueFrom(response);

  return dataResponse.data;
};

const getStyles = (theme: GrafanaTheme2) => ({
  form: css`
    max-width: 800px;
    margin-top: ${theme.spacing(3)};
  `,
  intro: css`
    color: ${theme.colors.text.secondary};
    margin-bottom: ${theme.spacing(2)};
  `,
  sections: css`
    display: flex;
    flex-direction: column;
    gap: ${theme.spacing(2)};
    margin-bottom: ${theme.spacing(2)};
  `,
  preview: css`
    color: ${theme.colors.text.secondary};
    font-family: ${theme.typography.fontFamilyMonospace};
    font-size: ${theme.typography.bodySmall.fontSize};
    word-break: break-all;
    margin-top: ${theme.spacing(0.5)};
  `,
  status: css`
    display: flex;
    align-items: center;
    gap: ${theme.spacing(0.5)};
    color: ${theme.colors.text.secondary};
    font-size: ${theme.typography.bodySmall.fontSize};
    margin-top: ${theme.spacing(0.5)};
  `,
  serviceField: css`
    &:not(:last-child) {
      margin-bottom: ${theme.spacing(2.5)};
    }
  `,
  fieldTight: css`
    margin-bottom: 0;
  `,
  statusSuccess: css`
    color: ${theme.colors.success.text};
  `,
  statusWarning: css`
    color: ${theme.colors.warning.text};
  `,
  statusError: css`
    color: ${theme.colors.error.text};
  `,
  footer: css`
    display: flex;
    justify-content: flex-end;
    gap: ${theme.spacing(1)};
  `,
});
