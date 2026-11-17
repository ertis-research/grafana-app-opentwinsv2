import { SceneObjectBase } from '@grafana/scenes';
import { ComboboxOption } from '@grafana/ui';
import { InferencePipelinesSceneState } from './inferencePipelines.types';
import { InferencePipelinesRenderer } from './InferencePipelinesRenderer';
import { inferencePipelinesService, PropertyMapping, TargetEvent } from 'services/inferencePipelinesService';
import { thingService } from 'services/thingService';
import { describeApiError } from 'services/baseClient';
import { bentloyService } from 'services/bentloyService';

/** Things offered as pipeline sources; the selector is not searchable, so it lists a single large page. */
const SOURCE_THINGS_PAGE_SIZE = 100;

export class InferencePipelinesScene extends SceneObjectBase<InferencePipelinesSceneState> {
  static Component = InferencePipelinesRenderer;

  constructor(initialState: Partial<InferencePipelinesSceneState> = {}) {
    super({
      name: '',
      cron: '',
      selectedModel: null,
      sourceThings: [],
      targetEvents: [],
      automations: [],
      selectedAutomation: null,
      executions: [],
      thingOptions: [],
      modelOptions: [],
      isLoading: false,
      isActionLoading: false,
      message: null,
      ...initialState,
    });

    this.loadAllInitialData();
  }

  loadAllInitialData = async () => {
    try {
      // Things and pipelines are reported inside the page (see below) instead of as global Grafana alerts
      const results = await Promise.allSettled([
        thingService.getThingsSummary({ page: 1, pageSize: SOURCE_THINGS_PAGE_SIZE }, undefined, false),
        bentloyService.getModels(),
        inferencePipelinesService.listAutomations(false),
      ]);

      const [thingsRes, modelsRes, autosRes] = results;

      // 1. Source Things: the same WoT Things the backend validates the pipeline sources against
      if (thingsRes.status === 'fulfilled') {
        this.setState({
          thingOptions: thingsRes.value.items.map((thing) => ({
            label: thing.title || thing.id,
            value: thing.id,
            description: thing.title ? thing.id : undefined,
          })),
        });
      }

      // 2. Models: only deployed ones, since the backend rejects pipelines whose model Bentloy does not serve
      if (modelsRes.status === 'fulfilled') {
        const deployedModels = modelsRes.value.deployed?.items ?? [];
        const deployedModelNames: string[] = [
          ...new Set(deployedModels.map((model) => model.inferredModelName || model.modelSlug || model.id)),
        ];
        this.setState({ modelOptions: deployedModelNames.map((name) => ({ label: name, value: name })) });
      }

      // 3. Handling Automations
      if (autosRes.status === 'fulfilled') {
        const automationsData = autosRes.value;
        const automations = Array.isArray(automationsData) ? automationsData : [];
        this.setState({ automations });
        if (automations.length > 0 && !this.state.selectedAutomation) {
          this.onSelectAutomation(automations[0]);
        }
      }

      const loadErrors = [
        thingsRes.status === 'rejected' ? `Things: ${describeApiError(thingsRes.reason, 'request failed')}` : null,
        autosRes.status === 'rejected' ? `Pipelines: ${describeApiError(autosRes.reason, 'request failed')}` : null,
      ].filter((error): error is string => error !== null);
      if (loadErrors.length > 0) {
        this.setState({ message: { type: 'error', text: `Could not load ${loadErrors.join(' · ')}` } });
      }
    } catch (err) {
      console.error('Unexpected error loading initial data:', err);
    }
  };

  loadExecutions = async (id: number) => {
    try {
      const data = await inferencePipelinesService.getExecutions(id);
      this.setState({ executions: data });
    } catch (err) {
      console.error('Error loading executions:', err);
    }
  };

  onSelectAutomation = (auto: any) => {
    this.setState({ selectedAutomation: auto });
    if (auto?.id) {
      this.loadExecutions(auto.id);
    }
  };

  // --- Handlers ---
  handleCreateAutomation = async () => {
    const { name, cron, selectedModel, sourceThings, targetEvents } = this.state;
    this.setState({ isLoading: true, message: null });

    const source_things_record: Record<string, PropertyMapping[]> = {};
    sourceThings.forEach((thing) => {
      if (thing.id) {
        source_things_record[thing.id] = thing.mappings;
      }
    });

    // Kubernetes names must be DNS-1123 compliant (lowercase, alphanumeric and hyphens)
    const sanitizedName = name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    const payload = {
      name: sanitizedName,
      cron_expression: cron,
      ml_model: selectedModel?.value || '',
      source_things: source_things_record,
      target_events: targetEvents,
    };

    try {
      const result = await inferencePipelinesService.createAutomation(payload);
      this.setState({ message: { type: 'success', text: 'Inference pipeline created successfully!' } });
      this.resetForm();
      const updatedList = await inferencePipelinesService.listAutomations();
      this.setState({ automations: updatedList });
      this.onSelectAutomation(result);
    } catch (err) {
      this.setState({ message: { type: 'error', text: 'Failed to create pipeline. Verify your parameters.' } });
    } finally {
      this.setState({ isLoading: false });
    }
  };

  resetForm = () => {
    this.setState({
      name: '',
      cron: '',
      sourceThings: [],
      targetEvents: [],
      selectedModel: null,
    });
  };

  handleTrigger = async (id: number) => {
    this.setState({ isActionLoading: true });
    try {
      await inferencePipelinesService.triggerAutomation(id);
      this.setState({ message: { type: 'success', text: 'Manual execution triggered!' } });
      this.loadExecutions(id);
    } catch (err) {
      this.setState({ message: { type: 'error', text: 'Trigger failed.' } });
    } finally {
      this.setState({ isActionLoading: false });
    }
  };

  handleToggleStatus = async (auto: any) => {
    const newStatus = auto.status === 'active' ? 'paused' : 'active';
    try {
      await inferencePipelinesService.updateStatus(auto.id, newStatus);
      const updatedList = await inferencePipelinesService.listAutomations();
      this.setState({
        automations: updatedList,
        selectedAutomation: { ...auto, status: newStatus },
      });
    } catch (err) {
      console.error('Status update failed');
    }
  };

  handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this pipeline?')) {
      return;
    }
    try {
      await inferencePipelinesService.deleteAutomation(id);
      const updatedList = await inferencePipelinesService.listAutomations();
      this.setState({ automations: updatedList });
      this.onSelectAutomation(updatedList[0] || null);
    } catch (err) {
      console.error('Delete failed');
    }
  };

  onNameChange = (name: string) => this.setState({ name });
  onCronChange = (cron: string) => this.setState({ cron });
  onModelChange = (selectedModel: ComboboxOption<string> | null) => this.setState({ selectedModel });
  
  onAddSourceThing = () => {
    this.setState({ sourceThings: [...this.state.sourceThings, { id: '', mappings: [] }] });
  };

  onRemoveSourceThing = (index: number) => {
    this.setState({ sourceThings: this.state.sourceThings.filter((_, i) => i !== index) });
  };

  onSourceThingIdChange = (index: number, id: string) => {
    const next = [...this.state.sourceThings];
    next[index].id = id;
    this.setState({ sourceThings: next });
  };

  onAddMapping = (thingIndex: number) => {
    const next = [...this.state.sourceThings];
    next[thingIndex].mappings.push({ property: '', mapping_key: '' });
    this.setState({ sourceThings: next });
  };

  onRemoveMapping = (thingIndex: number, mappingIndex: number) => {
    const next = [...this.state.sourceThings];
    next[thingIndex].mappings.splice(mappingIndex, 1);
    this.setState({ sourceThings: next });
  };

  onMappingChange = (thingIndex: number, mappingIndex: number, field: keyof PropertyMapping, value: string) => {
    const next = [...this.state.sourceThings];
    next[thingIndex].mappings[mappingIndex][field] = value;
    this.setState({ sourceThings: next });
  };

  onAddTargetEvent = () => {
    this.setState({ targetEvents: [...this.state.targetEvents, { topic: '', event_type: '' }] });
  };

  onRemoveTargetEvent = (index: number) => {
    this.setState({ targetEvents: this.state.targetEvents.filter((_, i) => i !== index) });
  };

  onTargetEventChange = (index: number, field: keyof TargetEvent, value: string) => {
    const next = [...this.state.targetEvents];
    next[index][field] = value;
    this.setState({ targetEvents: next });
  };

  onMessageRemove = () => this.setState({ message: null });
}
