import { SceneObjectBase } from '@grafana/scenes';
import { AutomationRuleForm } from './AutomationRuleForm';

export interface AutomationSceneState {
  // Empty for now as AutomationRuleForm handles its own state
}

export class AutomationScene extends SceneObjectBase<AutomationSceneState> {
  static Component = AutomationRuleForm;

  constructor(initialState: Partial<AutomationSceneState> = {}) {
    super({
      ...initialState,
    });
  }
}
