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

## 4. Working Agreement for Claude (Strict Rules)

### Agents
The main agent coordinates and verifies; it does not do the work of the project agents itself. Always delegate to the agents defined in `.claude/agents/`:
* **`project-reader` (Haiku):** every search or read of project files needed to gather context.
* **`code-writer` (Sonnet):** every code change (implementation, refactors, fixes, tests).
* **`tester` (Haiku, Playwright):** visual and behavioural checks in the browser at `http://localhost:3000` (user `admin`, password `admin`). Use it after any UI change, without asking first.

After each agent reports back, the main agent checks the result (diff, typecheck/lint/test output, screenshots) against what the user asked before reporting to the user.

### Commits
* **Claude never commits** (nor pushes). The user makes every commit; Claude may only propose the commit message when asked.
* Commit messages must follow **Conventional Commits** and be written **in English** (e.g. `feat: add live deployment logs`, `fix: ...`, `refactor: ...`).
