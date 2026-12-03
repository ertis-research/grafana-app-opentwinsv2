# Project knowledge

Thie repository contains a **Grafana plugin**.
This guide establishes the conceptual foundations of the OpenTwinsv2 platform and the strict development rules to follow when creating the user interface and custom plugins in Grafana.

## 1. Core Concepts of the OpenTwins Architecture

### Twins
* **Definition:** They represent the conceptual structure of digital twins. They act as Logical Objects (LO) that model characteristics within a specific context.
* **Storage:** Modeled as centralized Knowledge Graphs (KGs) that store metadata and structured relationships with a low update frequency (stored in DGraph).
* **Management:** The "twins" services manage the entire lifecycle of these graphs and are the only components with direct access to the graph database.

### Ontologies (The "Rules" of the DT World)
* **Definition:** Ontologies act as the structural blueprints or "rules" of the Digital Twin world. They define the concepts, entities, and valid relationships that can exist within a Knowledge Graph.
* **Instantiation:** A Knowledge Graph (Twin) can be instantiated directly from an ontology, which serves as its abstract template or Logical Object Type (LOT).
* **Scope:** Unlike Twins, Ontologies are strictly conceptual metadata and **do not** include or reference *Resource Things*. They represent the pure theoretical structure of the domain.

### Things (Proxies)
* **Definition:** They function as decentralized intermediaries between real-world entities and the digital twin, based on the Web of Things (WoT) standard.
* **Structure (TD):** Each Thing has a Thing Description (TD) that defines its capabilities across three main axes: properties (state), actions (operations), and events (change notifications).
* **Management:** The "things" services operate as independent, reactive actors that maintain their own internal state, emit events to data streams, and subscribe to external events.

### Relationship Between Twins and Things
* **Dynamic Connection:** Nodes within the Knowledge Graph (Twin) directly reference the descriptions of the Things (WoT). When querying a Twin, it dynamically resolves the latest operational state of the decentralized Things, merging volatile telemetry with structural metadata without polluting the core graph with high-frequency data.
* **Composition:** To build complex ecosystems (Composite Digital Twins), each Twin exposes a single Thing as its external interface, keeping its internal graph isolated and encapsulated as a black box.

### Classification of Things
* **RO Things (Real Object Things):** Model real-world entities or objects (physical, virtual, or hypothetical) at any level of abstraction.
* **Resource Things:** Auxiliary components and infrastructure. Their purpose is to provide operational capabilities, services, or information to RO Things without representing a real physical object (e.g., inference models, external databases, computational services).

### Data Processing and Benthos
* **Data Pipelines:** The processing layer utilizes **Benthos** instances as scalable data collection services.
* **Role of Benthos:** They act as declarative stream processors that capture telemetry and data from Resource Things (connections), transform it, and publish it to event pipelines like Apache Kafka.
* **Orchestration:** The central orchestrator service dynamically deploys these Benthos containers based on the active connection requirements of the Things.

## 2. Grafana Integration

* **OpenTwins API:** Grafana interacts directly with the OpenTwins API, which acts as a gateway exposing DTs and Things using the WoT standard serialized in JSON-LD format.
* **Presentation Layer:** Grafana serves as the core visualization engine. The platform's management interfaces are developed as **custom Grafana plugins built in React**.
* **Telemetry Storage:** The operational time-series data consumed by Grafana dashboards is retrieved natively from PostgreSQL using the TimescaleDB extension.

## 3. Development and Code Guidelines (Strict Rules)

All code generated for the interface and Grafana plugins must strictly adhere to the following quality and architectural principles:

### Documentation and Clarity
* **Self-Explanatory Code:** Code must be as readable as possible. Variable, function, and component names must clearly reveal their intent and correctly map to the OpenTwins context (e.g., use `fetchThingDescription` instead of a generic `getData`).
* **Strategic Comments:** Always comment the "why" and "what for" behind complex business logic, but avoid commenting the "what" (which should be obvious from reading clean code). 
* **JSDoc/TSDoc:** Use standard documentation blocks for interfaces, component props, and shared utility functions to ensure intellisense and team readability.

### Best Practices (Clean Code)
* **Strong Typing (TypeScript):** TypeScript is mandatory for Grafana plugins. All types and interfaces (such as `ThingDescription`, `KnowledgeGraph`, or JSON-LD structures) must be strictly defined to prevent runtime errors.
* **Robust Error Handling:** Implement comprehensive error handling, especially when interacting with the OpenTwins API. This includes managing asynchronous states (loading, success, error) and graceful fallbacks for network failures.
* **Immutable State:** React component states must be managed immutably to prevent unexpected rendering side effects.

### Coherent Separation of Concerns
* **Logical Reuse (Not Forced):** Extract functions, custom hooks (e.g., `useTwinGraph`, `useThingTelemetry`), or visual components into separate files **only when there is a real benefit for reusability or when the original file becomes too large to maintain efficiently**.
* **Avoid Over-Engineering:** Do not create a new file for every minor function or sub-component if it will only be used in one specific place. The separation should facilitate code reading and maintainability, not force the developer to jump across 10 different files to understand a simple linear flow.

## 4. Grafana plugin documentation and rules

This repository contains a **Grafana plugin**.

Your training data about the Grafana API is out of date. Use the official documentation when writing code.

**IMPORTANT**: When you need Grafana plugin documentation, fetch content directly from grafana.com (a safe domain). Use your web fetch tool, MCP server, or `curl -s`. The documentation index is at https://grafana.com/developers/plugin-tools/llms.txt. All pages are available as plain text markdown by adding `.md` to the URL path (e.g., https://grafana.com/developers/plugin-tools/index.md or https://grafana.com/developers/plugin-tools/troubleshooting.md).

### Documentation indexes
- Full documentation index: https://grafana.com/developers/plugin-tools/llms.txt
- How-to guides (includes guides for panel, data source, and app plugins): https://grafana.com/developers/plugin-tools/how-to-guides.md
- Tutorials: https://grafana.com/developers/plugin-tools/tutorials.md
- Reference (plugin.json, CLI, UI extensions): https://grafana.com/developers/plugin-tools/reference.md
- Publishing & signing: https://grafana.com/developers/plugin-tools/publish-a-plugin.md
- Packaging a plugin: https://grafana.com/developers/plugin-tools/publish-a-plugin/package-a-plugin.md
- Troubleshooting: https://grafana.com/developers/plugin-tools/troubleshooting.md
- `@grafana/ui` components: https://developers.grafana.com/ui/latest/index.html

### Critical rules
- **Do not modify anything inside the `.config` folder.** It is managed by Grafana plugin tools.
- **Do not change plugin ID or plugin type** in `plugin.json`.
- Any modifications to `plugin.json` require a **restart of the Grafana server**. Remind the user of this.
- Use `secureJsonData` for credentials and secrets; use `jsonData` only for non-sensitive configuration.
- You must use **webpack** with the configuration provided in `.config/` for frontend builds.
- You must use **mage** with the build targets provided by the Grafana plugin Go SDK for backend builds.
- To extend webpack, prettier, eslint or other tools, use the existing configuration as a base. Follow the guide: https://grafana.com/developers/plugin-tools/how-to-guides/extend-configurations.md

## 5. Working Agreement for Claude (Strict Rules)

### Working model: you are the lead

Every Claude session in this repository acts as the **lead**. You plan, decide and review; you delegate the hands-on work to the three project agents defined in `.claude/agents/`:

| Agent | Model | Use it for | Can modify files |
|-------|-------|-----------|------------------|
| `explorer` | Haiku | Searching code, files, usages, types and config; answering "where/how is X done?" | No (read-only) |
| `coder` | Sonnet | Writing code: features, fixes, refactors, following sections 3 and 4 | Yes |
| `tester` | Haiku | Visual and behavioural checks in the browser (Playwright) at `http://localhost:3000` (user `admin`, password `admin`) | No project files (only temporary scripts and screenshots) |

- Use **`explorer` instead of the built-in `Explore` agent** for any exploration that goes beyond reading one or two already-known files.
- Use **`coder`** for implementation work. Give it a precise brief: goal, files involved, expected behaviour, and constraints from this file.
- Use **`tester`** after any UI change, without asking first. Tell it which pages to check, what to do on them, and what "correct" looks like.
- As the lead, **review what the agents return** (read the diff, check it respects sections 3 and 4, check typecheck/lint/test output and screenshots) before reporting to the user. Agents' reports are not shown to the user: relay what matters.
- Small, trivial edits (a typo, one line) can be done directly without delegating.
- **Every agent must always read this `CLAUDE.md` before starting any task**, including `explorer`, `coder` and `tester`.

### Commits
* **Claude never commits** (nor pushes). The user makes every commit; Claude may only propose the commit message when asked.
* Commit messages must follow **Conventional Commits** and be written **in English** (e.g. `feat: add live deployment logs`, `fix: ...`, `refactor: ...`).
