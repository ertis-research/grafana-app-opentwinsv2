import { ComboboxOption } from '@grafana/ui';
import { SceneObjectState } from '@grafana/scenes';
import { PropertyMapping, TargetEvent } from 'services/inferencePipelinesService';

export interface SourceThingUI {
  id: string;
  mappings: PropertyMapping[];
}

export interface InferencePipelinesSceneState extends SceneObjectState {
  // Form States
  name: string;
  cron: string;
  selectedModel: ComboboxOption<string> | null;
  sourceThings: SourceThingUI[];
  targetEvents: TargetEvent[];

  // Data States
  automations: any[];
  selectedAutomation: any | null;
  executions: any[];
  thingOptions: Array<ComboboxOption<string>>;
  modelOptions: Array<ComboboxOption<string>>;
  isLoading: boolean;
  isActionLoading: boolean;
  message: { type: 'success' | 'error'; text: string } | null;
}
