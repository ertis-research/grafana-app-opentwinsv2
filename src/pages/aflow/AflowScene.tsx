import { SceneObjectBase } from '@grafana/scenes';
import { AflowSceneState } from './aflowTypes';
import { AflowRenderer } from './AflowRenderer';
import { opentrackService, PropertyMapping, TargetEvent } from '../../services/opentrackService';
import { mlService } from '../../services/mlServices';
import { twinsService } from '../../services/twinsService';
import { ComboboxOption } from '@grafana/ui';

export class AflowScene extends SceneObjectBase<AflowSceneState> {
  static Component = AflowRenderer;

  constructor(initialState: Partial<AflowSceneState> = {}) {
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
      const results = await Promise.allSettled([
        opentrackService.listThings(),
        mlService.listModels(),
        opentrackService.listAutomations(),
        twinsService.getTwins({ page: 1, pageSize: 100 }),
      ]);

      const [thingsRes, modelsRes, autosRes, twinsRes] = results;

      // 1. Handling Things (Sensors)
      let thingOpts: Array<ComboboxOption<string>> = [];
      if (thingsRes.status === 'fulfilled' && Array.isArray(thingsRes.value)) {
        thingOpts = thingsRes.value.map((t: any) => ({
          label: String(t.title || t.id || t),
          value: String(t.id || t),
        }));
      }

      // Fallback to twins if opentrack fails or returns empty
      if (thingOpts.length === 0 && twinsRes.status === 'fulfilled' && twinsRes.value?.items) {
        thingOpts = twinsRes.value.items.map((i: any) => ({ label: i.thingId, value: i.thingId }));
      }

      this.setState({ thingOptions: thingOpts });

      // 2. Handling Models
      if (modelsRes.status === 'fulfilled') {
        const modelsData = modelsRes.value;
        let allModels: string[] = [];

        if (Array.isArray(modelsData)) {
          allModels = modelsData.map((m) => m.inferred_model_name || m.model_slug || m.name || String(m));
        } else if (modelsData && typeof modelsData === 'object') {
          const extractNames = (arr: any) => {
            if (!Array.isArray(arr)) {
              return [];
            }
            return arr.map((m) => {
              if (typeof m === 'string') {
                return m;
              }
              return m.inferred_model_name || m.model_slug || m.name || String(m);
            });
          };
          const configured = extractNames(modelsData.configured_models);
          const discovered = extractNames(modelsData.discovered_models);
          const recentlyRouted = extractNames(modelsData.recently_routed_models);
          allModels = [...new Set([...configured, ...discovered, ...recentlyRouted])];
        }

        // Final fallback if empty
        if (allModels.length === 0) {
          allModels = ['anomaly-detector', 'linear-regression', 'random-forest'];
        }

        this.setState({ modelOptions: allModels.map((name) => ({ label: name, value: name })) });
      } else {
        // Hard fallback for development/demo
        this.setState({
          modelOptions: [
            { label: 'anomaly-detector', value: 'anomaly-detector' },
            { label: 'linear-regression', value: 'linear-regression' },
          ],
        });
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
    } catch (err) {
      console.error('Unexpected error loading initial data:', err);
    }
  };

  loadExecutions = async (id: number) => {
    try {
      const data = await opentrackService.getExecutions(id);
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
      const result = await opentrackService.createAutomation(payload);
      this.setState({ message: { type: 'success', text: 'IIoT Rule created successfully!' } });
      this.resetForm();
      const updatedList = await opentrackService.listAutomations();
      this.setState({ automations: updatedList });
      this.onSelectAutomation(result);
    } catch (err) {
      this.setState({ message: { type: 'error', text: 'Failed to create rule. Verify your parameters.' } });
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
      await opentrackService.triggerAutomation(id);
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
      await opentrackService.updateStatus(auto.id, newStatus);
      const updatedList = await opentrackService.listAutomations();
      this.setState({
        automations: updatedList,
        selectedAutomation: { ...auto, status: newStatus },
      });
    } catch (err) {
      console.error('Status update failed');
    }
  };

  handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this rule?')) {
      return;
    }
    try {
      await opentrackService.deleteAutomation(id);
      const updatedList = await opentrackService.listAutomations();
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
