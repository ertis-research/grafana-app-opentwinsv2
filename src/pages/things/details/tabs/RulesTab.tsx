import React, { useState } from 'react';
import { getThingDetailsStyles } from '../thingDetails.styles';
import { Alert, Badge, Button, ConfirmModal, IconButton, useStyles2 } from '@grafana/ui';
import { WoTThing } from 'types/wot.types';
import { thingService } from 'services/thingService';
import type { ThingDetailsScene } from '../ThingDetailsScene';
import { useThingEdit } from './useThingEdit';
import { TabEmptyState, TabHeader } from './TabLayout';
import { describeRule, ThingRule, toSimpleRule } from './rules/ruleModel';
import { RuleEditorModal } from './rules/RuleEditorModal';

/** Rules after saving `rule` as `name`, replacing `previousName` in place so a renamed rule keeps its position. */
const withRule = (rules: Record<string, ThingRule>, name: string, rule: ThingRule, previousName?: string): Record<string, ThingRule> => {
  const entries = Object.entries(rules);
  const index = entries.findIndex(([key]) => key === (previousName ?? name));
  return Object.fromEntries(index < 0 ? [...entries, [name, rule]] : entries.map((entry, i) => (i === index ? [name, rule] : entry)));
};

export const RulesTab: React.FC<{ thing: WoTThing; scene?: ThingDetailsScene }> = ({ thing, scene }) => {
  const styles = useStyles2(getThingDetailsStyles);
  const { runEdit, isSaving, error, clearError, canEdit } = useThingEdit(scene);
  // `null` opens the editor for a new rule
  const [editedRuleName, setEditedRuleName] = useState<string | null>();
  const [ruleToDelete, setRuleToDelete] = useState<string>();
  const [expandedJson, setExpandedJson] = useState<Record<string, boolean>>({});
  const rules: Record<string, ThingRule> = thing['otv2:rules'] ?? {};
  const subscribedEvents = new Set((thing['otv2:subscribedEvents'] ?? []).map((s) => s['otv2:event']));

  // Rules have no endpoint of their own: the whole Thing Description is saved with the new rule set
  const saveRules = (nextRules: Record<string, ThingRule>, failureMessage: string) => {
    const { ['otv2:rules']: _previous, ...rest } = thing;
    const td: WoTThing = Object.keys(nextRules).length > 0 ? { ...rest, 'otv2:rules': nextRules } : (rest as WoTThing);
    return runEdit(() => thingService.updateThing(td), failureMessage);
  };

  const closeEditor = () => {
    setEditedRuleName(undefined);
    clearError();
  };

  const saveRule = async (name: string, rule: ThingRule) => {
    if (await saveRules(withRule(rules, name, rule, editedRuleName ?? undefined), `Could not save the rule "${name}".`)) {
      setEditedRuleName(undefined);
    }
  };

  const deleteRule = async () => {
    const name = ruleToDelete!;
    setRuleToDelete(undefined);
    const { [name]: _deleted, ...remaining } = rules;
    await saveRules(remaining, `Could not delete the rule "${name}".`);
  };

  const ruleNames = Object.keys(rules);

  return (
    <>
      <TabHeader
        icon="code-branch"
        title="Rules"
        subtitle="What this Thing does when a subscribed event arrives: update its properties or emit events."
        count={ruleNames.length}
        actions={canEdit && ruleNames.length > 0 && <Button icon="plus" size="sm" onClick={() => setEditedRuleName(null)}>Add rule</Button>}
      />
      {error && editedRuleName === undefined && <Alert severity="error" title="Error" onRemove={clearError}>{error}</Alert>}

      {ruleNames.length === 0 ? (
        <TabEmptyState
          icon="code-branch"
          title="No rules yet"
          message="Rules make this Thing react to the events it is subscribed to, e.g. copy a value from a sensor into one of its properties."
          action={canEdit && <Button icon="plus" onClick={() => setEditedRuleName(null)}>Create the first rule</Button>}
        />
      ) : (
        <div className={styles.innerScroll}>
          {Object.entries(rules).map(([name, rule]) => {
            const simpleRule = toSimpleRule(rule);
            return (
              <div key={name} className={`${styles.dataCard} ${styles.noFlex}`}>
                <div className={`${styles.dataHeader} ${styles.dataHeaderWithActions}`}>
                  <span>
                    {name} {!simpleRule && <Badge text="Advanced" color="purple" tooltip="Written as JSONLogic: edit it in the advanced editor" />}
                  </span>
                  {canEdit && (
                    <span>
                      <IconButton name="pen" tooltip="Edit rule" disabled={isSaving} onClick={() => setEditedRuleName(name)} />
                      <IconButton name="trash-alt" tooltip="Delete rule" disabled={isSaving} onClick={() => setRuleToDelete(name)} />
                    </span>
                  )}
                </div>
                {rule['otv2:description'] && <div>{rule['otv2:description']}</div>}
                {simpleRule && <div className={styles.tabHeaderSubtitle}>{describeRule(simpleRule)}</div>}
                {simpleRule && !subscribedEvents.has(simpleRule.event) && (
                  <Alert severity="warning" title={`This Thing is not subscribed to ${simpleRule.event}: the rule never runs.`} />
                )}
                {simpleRule ? (
                  <div>
                    <Button
                      variant="secondary"
                      fill="text"
                      size="sm"
                      icon={expandedJson[name] ? 'angle-down' : 'angle-right'}
                      onClick={() => setExpandedJson((current) => ({ ...current, [name]: !current[name] }))}
                    >
                      JSON
                    </Button>
                    {expandedJson[name] && <pre className={styles.schemaBlock}>{JSON.stringify(rule, null, 2)}</pre>}
                  </div>
                ) : (
                  <pre className={styles.schemaBlock}>{JSON.stringify(rule, null, 2)}</pre>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editedRuleName !== undefined && (
        <RuleEditorModal
          thing={thing}
          ruleName={editedRuleName ?? undefined}
          rule={editedRuleName ? rules[editedRuleName] : undefined}
          isSaving={isSaving}
          error={error}
          onSave={saveRule}
          onDismiss={closeEditor}
        />
      )}
      <ConfirmModal
        isOpen={!!ruleToDelete}
        title="Delete rule"
        body={`Delete the rule "${ruleToDelete}"? The Thing will stop doing it when its event arrives.`}
        confirmText="Delete"
        onConfirm={deleteRule}
        onDismiss={() => setRuleToDelete(undefined)}
      />
    </>
  );
};
