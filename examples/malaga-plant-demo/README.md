# Malaga plant demo

Demo data for OpenTwins v2. The scenario is ACME Metal Parts, a company with a stamping plant in Malaga. One MQTT message travels through the whole chain:

1. The message updates Press 1.
2. Every minute, an inference pipeline passes Press 1's data to a failure model.
3. The line 1 andon light turns red when the model predicts a failure.

Six twins describe the plant from different angles (structure, maintenance, energy, safety and quality) and share the same Things. A group twin nests three of them.

## Contents

| Folder | What it holds | Created with |
| --- | --- | --- |
| `ontologies/` | `demo-workshop` and `demo-energy` ontologies (Turtle) | `POST /twins/ontologies/{id}` (multipart `ontologyFile`) |
| `connections/` | MQTT connection `urn:connections:mqtt:demo-workshop` (Resource Thing) | `POST /connections` |
| `things/` | Thing Descriptions of the RO Things | `POST /things/things` |
| `model/` | Failure model `press-failure`: Ludwig configuration (`config.json`) and training dataset (`data.csv`) | `POST /api/mlops/experiments` (kMLOps), then `POST /deploy_model` (Bentloy) |
| `pipelines/` | Inference pipeline `urn:inference-pipelines:press-failure` | `POST /api/v1/pipelines` (inference pipelines API) |
| `twins/*.jsonld` | Knowledge graph of each twin, as the twin editor sends it | `POST /twins/twins/{id}` |
| `twins/interfaces/` | Interface Thing of each twin (readable title and description) | `PUT /things/things/{id}` after creating the twin |
| `install.mjs` | Script that creates everything in the right order | |

### Things

| Thing | ID | Data source |
| --- | --- | --- |
| Demo workshop sensors (connection) | `urn:connections:mqtt:demo-workshop` | Mosquitto, topic `demo/workshop/#` |
| Press 1 | `urn:demo:workshop:press-1` | MQTT telemetry (rpm, temperature, vibration, pressure), copied to its state by the rule `copyTelemetryToState` |
| Press failure (pipeline) | `urn:inference-pipelines:press-failure` | Reads Press 1 every minute and runs the model `press-failure` |
| Line 1 andon light | `urn:demo:workshop:andon-1` | `FAILURE_PREDICTION` event (sets `alarm` and `color`) |
| Press 2 | `urn:demo:workshop:press-2` | None (default values) |
| Robot arm 1 | `urn:demo:workshop:robot-1` | None (default values) |
| Conveyor 1 | `urn:demo:workshop:conveyor-1` | None (default values) |

### Twins

| Twin | Nodes | Shared Things | Content |
| --- | --- | --- | --- |
| `urn:demo:plant:twin` | 41 | Press 1, Press 2, Robot arm 1, Conveyor 1, andon light, pipeline | Company, site, buildings, halls, lines, cells, shifts, teams, products, KPIs, work order |
| `urn:demo:maintenance:twin` | 16 | Press 1, Press 2, Robot arm 1, andon light, pipeline | Maintenance plans, technicians, work orders, spare parts |
| `urn:demo:energy:twin` | 10 | Press 1, Press 2, Robot arm 1, Conveyor 1 | Contract, tariffs, electrical panel, meter, saving target |
| `urn:demo:safety:twin` | 8 | Press 1, Robot arm 1 | Safety zone, risk assessment, hazards, emergency stop |
| `urn:demo:quality:twin` | 7 | Press 1 | Control plan, checks, gauge, batch |
| `urn:demo:group:twin` | 8 | The plant, maintenance and quality twins | ACME Group, headquarters, Valencia plant, departments |

The relations use `otv2:hasChild` for composition and `otv2:hasPart` for aggregation. Any other key, such as `poweredBy` or `readsFrom`, is an associative relation.

## Requirements

- An empty OpenTwins v2 platform, with Grafana and this plugin configured. The IDs above must not exist yet.
- The Mosquitto broker reachable from the cluster as `opentwinsv2-mosquitto.opentwinsv2:1883` (service `opentwinsv2-mosquitto` in namespace `opentwinsv2`). If the broker has another address, edit `connections/demo-workshop-sensors.json` before installing.
- The ML services (kMLOps and Bentloy) running and configured in the plugin.
- Node.js 18 or later.

## The failure model

The pipeline calls a model deployed in Bentloy as `press-failure`. It is a Ludwig `ecd` model. It reads `rpm`, `temperature`, `vibration`, `pressure` (numbers) and `machine_type` (category), and predicts `failure` (binary). The pipeline sends `machine_type` as the static input `A`.

The dataset `model/data.csv` has 1,000 rows of press readings labelled with whether the press failed.

The script trains the model in kMLOps from `model/data.csv` with `model/config.json`, and waits for the training. Then it deploys the latest finished run in Bentloy and waits for the image build. On the original platform, training took about 3 minutes and deployment about 7.

Bentloy may normalize the deployment name. The script reads the name Bentloy serves the model under and writes it into the pipeline's `ml_model` before creating the pipeline.

If the model is already deployed, run the script with `--skip-model`. The pipeline then uses `ml_model` from `pipelines/press-failure.json` as it is, so it must match the name of that deployment.

## Installation

From this folder:

```bash
node install.mjs --dry-run      # lists the requests without sending them
node install.mjs                # full install, about 10 minutes because of the model
node install.mjs --skip-model   # when the model is already deployed
```

The script talks to the platform through the Grafana plugin proxy. It reads these environment variables:

| Variable | Default |
| --- | --- |
| `GRAFANA_URL` | `http://localhost:3000` |
| `GRAFANA_USER` | `admin` |
| `GRAFANA_PASSWORD` | `admin` |

It stops at the first failed request and prints the response. To retry, delete what was already created and run it again.

The order matters for three reasons:

- Things must exist before the twins that reference them.
- Press 1 and the deployed model must exist before the pipeline that uses them.
- The group twin goes last, because it nests the interface Things of the other twins.

## Trying it out

Publish telemetry for Press 1:

```bash
kubectl exec -n opentwinsv2 deploy/opentwinsv2-mosquitto -- \
  mosquitto_pub -h localhost -t demo/workshop/press-1 \
  -m '{"rpm":1800,"temperature":85.2,"vibration":0.45,"pressure":101.9}'
```

Within a few seconds, Press 1 shows the new values. Within a minute, the pipeline runs and the andon light's `alarm` and `color` follow the prediction.

## Notes

- These are the files the demo was originally built from, not an export from the platform. The platform's exports lose information:
  - The TTL export of ontologies drops the properties and any node whose name has spaces.
  - The TTL export of twins drops the edges to Things and the `@type` of the nodes.
  - The JSON-LD export of twins names Things by title instead of ID, mixes in live telemetry, and repeats edges from other twins.
- Press 1, the connection and the pipeline were created from the UI. Their files are the Thing Descriptions the platform stored.
- The `demo-workshop` and `demo-energy` ontologies are independent of the twins. They show the ontology pages and creating a twin from an ontology.
