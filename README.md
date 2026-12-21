<p align="center"><img src="src/img/logo.svg" alt="OpenTwins logo" width="120"></p>

<h1 align="center">OpenTwinsV2</h1>

<p align="center">Build, manage and visualize composite digital twins from Grafana.</p>

<p align="center">
  <a href="https://ertis-research.github.io/opentwins/"><img src="https://img.shields.io/badge/docs-OpenTwinsV2-blue" alt="Documentation"></a>
  <img src="https://img.shields.io/badge/version-2.0.0--alpha.1-orange" alt="Version 2.0.0-alpha.1">
  <img src="https://img.shields.io/badge/Grafana-%3E%3D12.3.0-F46800" alt="Grafana >=12.3.0">
  <a href="https://github.com/ertis-research/opentwins"><img src="https://img.shields.io/badge/GitHub-OpenTwinsV2-181717?logo=github" alt="OpenTwinsV2 on GitHub"></a>
  <a href="https://github.com/ertis-research/grafana-app-opentwinsv2"><img src="https://img.shields.io/badge/GitHub-this%20plugin-181717?logo=github" alt="Plugin on GitHub"></a>
</p>

## What is this plugin?

This plugin is the management and visualization interface of OpenTwinsV2, the second version of the OpenTwins digital twin platform.

In OpenTwinsV2, digital twins are defined as knowledge graphs, optionally instantiated from an ontology, whose nodes reference Web of Things (WoT) Things that provide their live state. Each twin exposes a single Thing as its interface, which allows it to become part of larger twins, forming composite digital twins.

From this plugin you can create and explore twins, ontologies and Things, configure data connections (Benthos pipelines) and inference pipelines and models, and query and validate your twins, all through the OpenTwins API.

## Features

- **Twins**: create and explore digital twins and compose them into composite digital twins.
- **Things**: manage WoT Things and their Thing Descriptions.
- **Ontologies**: define the concepts and relationships of your domain.
- **Connections**: configure Benthos data pipelines that feed your Things.
- **Inference pipelines & models**: deploy and run machine learning models.
- **Validation & Query**: validate twins against ontologies and query the knowledge graph.

## Documentation

Installation, concepts and guides are available in the **[OpenTwinsV2 documentation](https://ertis-research.github.io/opentwins/)**.

The source code of the **[OpenTwinsV2 platform](https://github.com/ertis-research/opentwins)** and of **[this plugin](https://github.com/ertis-research/grafana-app-opentwinsv2)** is available on GitHub.

## Development

```bash
yarn install   # install dependencies
yarn dev       # build the plugin in watch mode
yarn build     # production build
yarn server    # start Grafana with the plugin (docker compose)
```

A ready-to-install example is available in [`examples/malaga-plant-demo/`](examples/malaga-plant-demo/).

## Releasing

1. Bump `version` in `package.json`.
2. Add a matching `## <version>` section to `CHANGELOG.md`.
3. Push to `main`.

The Release workflow then publishes `v<version>` with the plugin zip attached. Versions with an `-alpha.N`, `-beta.N` or `-rc.N` suffix are published as prereleases.
