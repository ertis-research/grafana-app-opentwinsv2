// Installs the Malaga plant demo on an empty OpenTwins platform through the Grafana plugin proxy.
//
// Usage:  node install.mjs [--dry-run] [--skip-model]
// Env:    GRAFANA_URL (default http://localhost:3000), GRAFANA_USER / GRAFANA_PASSWORD (default admin/admin)
//
// --skip-model  does not train nor deploy the ML model (use it when "press-failure" is already deployed).
//
// Requires Node 18+ (global fetch, FormData and Blob). It stops at the first failed request, so a
// partial install can be finished by deleting what was created and running it again.
import { access, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEMO_DIR = dirname(fileURLToPath(import.meta.url));
const GRAFANA_URL = (process.env.GRAFANA_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
const PROXY = `${GRAFANA_URL}/api/plugin-proxy/ertis-opentwinsv2-app`;
const AUTH = 'Basic ' + Buffer.from(`${process.env.GRAFANA_USER ?? 'admin'}:${process.env.GRAFANA_PASSWORD ?? 'admin'}`).toString('base64');
const DRY_RUN = process.argv.includes('--dry-run');
const SKIP_MODEL = process.argv.includes('--skip-model');
const enc = encodeURIComponent;

/** Name of the model (kMLOps experiment) and of its Bentloy deployment; `ml_model` in pipelines/press-failure.json. */
const MODEL_NAME = 'press-failure';
const MODEL_DATASET = 'model/data.csv';
const MODEL_CONFIG = 'model/config.json';
const POLL_INTERVAL_MS = 15_000;
// Measured on the original platform: training took about 3 minutes and the image build about 7
const TRAINING_TIMEOUT_MS = 30 * 60_000;
const DEPLOY_TIMEOUT_MS = 30 * 60_000;

const readDemoFile = (relativePath) => readFile(join(DEMO_DIR, relativePath), 'utf8');
const readDemoJson = async (relativePath) => JSON.parse(await readDemoFile(relativePath));

/** Sends one request and throws with the response body when the service rejects it. */
async function send(method, path, body, label) {
  if (DRY_RUN) {
    console.log(`[dry-run] ${method} ${path}  (${label})`);
    return;
  }
  const isForm = body instanceof FormData;
  const response = await fetch(PROXY + path, {
    method,
    headers: { Authorization: AUTH, ...(isForm ? {} : { 'Content-Type': 'application/json' }) },
    body: isForm ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`${method} ${path} (${label}) failed with ${response.status}: ${detail}`);
  }
  console.log(`ok  ${response.status}  ${label}`);
  const text = await response.text();
  return text ? JSON.parse(text) : undefined;
}

/** Read-only request used while waiting; never skipped by --dry-run because it is only reached without it. */
async function query(method, path, body) {
  const response = await fetch(PROXY + path, {
    method,
    headers: { Authorization: AUTH, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    throw new Error(`${method} ${path} failed with ${response.status}: ${(await response.text()).slice(0, 500)}`);
  }
  return response.json();
}

/** Calls `readStatus` every POLL_INTERVAL_MS until it returns a value other than `undefined`. */
async function waitFor(label, timeoutMs, readStatus) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const result = await readStatus();
    if (result !== undefined) {
      return result;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

/**
 * Trains the failure model in kMLOps and deploys its run in Bentloy under MODEL_NAME. Same requests
 * as the Models page of the plugin.
 *
 * @returns the name the pipeline must call the model by, as Bentloy reports it. It is the name the
 *   pipeline form offers (`inferred_model_name`), which Bentloy may normalize from MODEL_NAME.
 */
async function installModel() {
  const config = await readDemoJson(MODEL_CONFIG);
  const form = new FormData();
  form.append('csv_file', new Blob([await readDemoFile(MODEL_DATASET)], { type: 'text/csv' }), 'data.csv');
  form.append('config_json', JSON.stringify(config));
  form.append('model_type', typeof config.model_type === 'string' ? config.model_type : 'ecd');
  form.append('experiment_name', MODEL_NAME);
  form.append('model_name', MODEL_NAME);
  form.append('dependencies', '[]');
  await send('POST', '/ml-api/api/mlops/experiments', form, `training of model ${MODEL_NAME}`);
  if (DRY_RUN) {
    console.log(`[dry-run] wait for the training, then POST /bentloy-api/deploy_model and wait for the deployment`);
    return MODEL_NAME;
  }

  console.log(`    waiting for the training (it takes a few minutes)...`);
  await waitFor(`the training of ${MODEL_NAME}`, TRAINING_TIMEOUT_MS, async () => {
    const experiment = await query('GET', `/ml-api/api/mlops/experiments/${enc(MODEL_NAME)}`);
    if (experiment.status === 'completed') {
      return true;
    }
    if (experiment.status === 'failed' || experiment.status === 'cancelled') {
      throw new Error(`Training of ${MODEL_NAME} ${experiment.status}: ${experiment.status_reason ?? 'no reason given'}`);
    }
    return undefined;
  });

  const runs = await query('GET', `/ml-api/api/mlops/experiments/${enc(MODEL_NAME)}/runs?page=1&pageSize=50`);
  const latestRun = (runs.results ?? [])
    .filter((run) => run.status === 'FINISHED')
    .sort((a, b) => (b.start_time ?? 0) - (a.start_time ?? 0))[0];
  if (!latestRun) {
    throw new Error(`The training of ${MODEL_NAME} completed but it has no finished run to deploy`);
  }

  const operation = await send('POST', '/bentloy-api/deploy_model', {
    model_name: MODEL_NAME,
    replicas: 1,
    run_id: latestRun.run_id,
    model_uri: `runs:/${latestRun.run_id}/ludwig-model`,
    insecure_registry_tls: false,
    deployed_name: MODEL_NAME,
    append_date: false,
    experiment_name: MODEL_NAME,
    overwrite: false,
  }, `deployment of model ${MODEL_NAME} (run ${latestRun.run_id})`);
  // Older gateways answer a rejected deployment with a 200 and an `error` field
  if (operation?.error) {
    throw new Error(`Deployment of ${MODEL_NAME} rejected: ${operation.error}`);
  }

  console.log(`    waiting for the image build and rollout (it takes several minutes)...`);
  await waitFor(`the deployment of ${MODEL_NAME}`, DEPLOY_TIMEOUT_MS, async () => {
    const status = await query('POST', '/bentloy-api/deploy_status', { operation_id: operation.operation_id });
    if (status.status === 'ready') {
      return true;
    }
    if (String(status.status).includes('fail')) {
      throw new Error(`Deployment of ${MODEL_NAME} failed: ${status.error ?? status.message ?? 'no reason given'}`);
    }
    return undefined;
  });

  const deployments = await query('POST', '/bentloy-api/list_models', { page: 1, page_size: 100 });
  const deployment = (deployments.discovered_models ?? []).find((model) => model.run_id === latestRun.run_id);
  const servedName = deployment?.inferred_model_name || deployment?.model_slug || MODEL_NAME;
  console.log(`ok  model deployed, served as "${servedName}"`);
  return servedName;
}

async function installOntology(ontologyId, file) {
  const form = new FormData();
  form.append('ontologyFile', new Blob([await readDemoFile(file)], { type: 'text/turtle' }), `${ontologyId}.ttl`);
  await send('POST', `/api/twins/ontologies/${enc(ontologyId)}`, form, `ontology ${ontologyId}`);
}

async function installThing(file) {
  const td = await readDemoJson(file);
  await send('POST', '/api/things/things', td, `thing ${td.id}`);
}

/**
 * The twins service creates the interface Thing of the twin with the twin id as title; the PUT
 * afterwards gives it a readable title and description, as the original demo did.
 */
async function installTwin(twinId, graphFile, interfaceFile) {
  await send('POST', `/api/twins/twins/${enc(twinId)}`, await readDemoJson(graphFile), `twin ${twinId}`);
  if (interfaceFile) {
    await send('PUT', `/api/things/things/${enc(twinId)}`, await readDemoJson(interfaceFile), `interface Thing of ${twinId}`);
  }
}

async function main() {
  console.log(`${DRY_RUN ? 'Dry run against' : 'Installing on'} ${GRAFANA_URL}\n`);

  // Checked first so a missing dataset does not leave a half-installed demo
  if (!SKIP_MODEL) {
    await access(join(DEMO_DIR, MODEL_DATASET)).catch(() => {
      throw new Error(`${MODEL_DATASET} not found: add the training dataset, or run with --skip-model if "${MODEL_NAME}" is already deployed`);
    });
  }

  // 1. Ontologies: standalone, no twin of the demo depends on them
  await installOntology('demo-workshop', 'ontologies/demo-workshop.ttl');
  await installOntology('demo-energy', 'ontologies/demo-energy.ttl');

  // 2. MQTT connection: the orchestrator deploys its Benthos, which Press 1 subscribes to
  const connection = await readDemoJson('connections/demo-workshop-sensors.json');
  await send('POST', '/api/connections', connection, `connection ${connection.id}`);

  // 3. Things: Press 1 first, because the pipeline reads it
  for (const name of ['press-1', 'press-2', 'robot-1', 'conveyor-1', 'andon-1']) {
    await installThing(`things/${name}.json`);
  }

  // 4. ML model: the pipeline calls it by its deployment name
  let servedModelName = MODEL_NAME;
  if (SKIP_MODEL) {
    console.log(`--  model ${MODEL_NAME} skipped (--skip-model)`);
  } else {
    servedModelName = await installModel();
  }

  // 5. Inference pipeline: needs Press 1 and the deployed model, called by the name Bentloy serves it as
  const pipeline = await readDemoJson('pipelines/press-failure.json');
  pipeline.properties.ml_model.const = servedModelName;
  pipeline.description = `Runs the model ${servedModelName} on schedule ${pipeline.properties.cron_expression.const}.`;
  await send('POST', '/inference-pipelines-api/api/v1/pipelines', pipeline, `pipeline ${pipeline.id}`);

  // 6. Twins: they reference the Things above; the group twin goes last because it nests other twins
  for (const name of ['plant', 'maintenance', 'energy', 'safety', 'quality']) {
    await installTwin(`urn:demo:${name}:twin`, `twins/${name}.jsonld`, `twins/interfaces/${name}.json`);
  }
  await installTwin('urn:demo:group:twin', 'twins/group.jsonld');

  console.log(DRY_RUN ? '\nDry run finished: nothing was sent.' : '\nDemo installed.');
}

main().catch((error) => {
  console.error(`\n${error.message}`);
  process.exit(1);
});
