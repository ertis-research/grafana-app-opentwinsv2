import React from 'react';
import { SceneComponentProps } from '@grafana/scenes';
import { 
  Field, 
  Input, 
  Button, 
  Box, 
  Stack, 
  IconButton, 
  useStyles2, 
  Label, 
  Combobox, 
  FieldSet,
  Alert,
  ComboboxOption,
  Badge,
  Icon,
  Card
} from '@grafana/ui';
import { InferencePipelinesScene } from './InferencePipelinesScene';
import { getStyles } from './inferencePipelines.styles';

export const InferencePipelinesRenderer: React.FC<SceneComponentProps<InferencePipelinesScene>> = ({ model }) => {
  const state = model.useState();
  const styles = useStyles2(getStyles);

  const isFormInvalid = !state.name || !state.cron || !state.selectedModel || state.sourceThings.length === 0;

  return (
    <div className={styles.wrapper}>
      {/* HEADER */}
      <div className={styles.topHeader}>
        <div>
          <h1 style={{ margin: 0, fontSize: '28px' }}>Inference Pipelines</h1>
          <span style={{ color: 'gray' }}>Feed Thing properties into trained models and publish their predictions to Kafka.</span>
        </div>
        <div className={styles.statusBadge}>
          <Icon name="bolt" color="orange" />
          <span style={{ color: '#5794f2' }}>GATEWAY ACTIVE</span>
        </div>
      </div>

      <div className={styles.mainGrid}>
        {/* COLUMN 1: BUILDER */}
        <div className={styles.sectionContainer}>
          <div className={styles.sectionHeader}>
            <Icon name="plus-circle" size="xl" /> Define New Logic
          </div>
          <p style={{ color: 'gray', fontSize: '13px', marginBottom: '15px' }}>Configure how and when the AI should process your data.</p>
          
          <div className={styles.scrollContainer}>
            {state.message && (
              <Alert 
                title={state.message.text} 
                severity={state.message.type} 
                onRemove={() => model.onMessageRemove()} 
                style={{marginBottom: '15px'}} 
              />
            )}
            
            <FieldSet label="1. General Identity">
              <Field label="Pipeline Name" description="Give a clear name to this inference pipeline.">
                <Input 
                  value={state.name} 
                  onChange={(e) => model.onNameChange(e.currentTarget.value)} 
                  placeholder="e.g. Temperature Monitor" 
                />
              </Field>
              <Field label="Schedule (Cron)" description="Frequency (e.g. */5 * * * *)">
                <Input 
                  value={state.cron} 
                  onChange={(e) => model.onCronChange(e.currentTarget.value)} 
                  placeholder="*/5 * * * *" 
                />
              </Field>
              <Field label="Deployed Model" description="Select the deployed model that will make the predictions">
                <Combobox
                  options={state.modelOptions}
                  placeholder={state.modelOptions.length === 0 ? 'No deployed models: deploy one in the Machine Learning tab' : 'Select a deployed model'}
                  value={state.selectedModel}
                  onChange={(val: ComboboxOption<string> | null) => model.onModelChange(val)}
                />
              </Field>
            </FieldSet>

            <div className={styles.dynamicSection}>
              <Label style={{fontSize: '14px', color: '#5794f2', marginBottom: '10px'}}>2. Input Sensors (Data Sources)</Label>
              {state.sourceThings.map((thing, tIdx) => (
                <div key={tIdx} className={styles.itemBox}>
                  <div style={{marginBottom: '10px'}}>
                    <Stack direction="row" alignItems="flex-end" justifyContent="space-between">
                      <div style={{flex: 1}}>
                        <Field label="Choose Thing">
                          <Combobox
                            options={state.thingOptions}
                            value={state.thingOptions.find(o => o.value === thing.id)}
                            onChange={(val: ComboboxOption<string> | null) => {
                              model.onSourceThingIdChange(tIdx, val?.value || '');
                            }}
                          />
                        </Field>
                      </div>
                      <IconButton 
                        aria-label="Remove thing" 
                        name="trash-alt" 
                        variant="destructive" 
                        onClick={() => model.onRemoveSourceThing(tIdx)} 
                      />
                    </Stack>
                  </div>
                  <div style={{marginLeft: '15px', borderLeft: '2px solid #333', paddingLeft: '15px'}}>
                    {thing.mappings.map((m, mIdx) => (
                      <div key={mIdx} style={{marginTop: '15px', padding: '10px', background: 'rgba(255,255,255,0.03)', borderRadius: '4px'}}>
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
                          <div style={{flex: 1}}>
                            <Field label="Sensor Property">
                              <Input 
                                placeholder="e.g. temp" 
                                value={m.property} 
                                onChange={(e) => model.onMappingChange(tIdx, mIdx, 'property', e.currentTarget.value)} 
                              />
                            </Field>
                            <Field label="Mapping Key (v1, v2...)">
                              <Input 
                                placeholder="e.g. v1" 
                                value={m.mapping_key} 
                                onChange={(e) => model.onMappingChange(tIdx, mIdx, 'mapping_key', e.currentTarget.value)} 
                              />
                            </Field>
                          </div>
                          <IconButton 
                            aria-label="Remove mapping" 
                            name="times" 
                            size="sm" 
                            style={{marginLeft: '10px'}} 
                            onClick={() => model.onRemoveMapping(tIdx, mIdx)} 
                          />
                        </div>
                      </div>
                    ))}
                    <Button 
                      variant="secondary" 
                      size="sm" 
                      icon="plus" 
                      style={{marginTop: '10px'}} 
                      onClick={() => model.onAddMapping(tIdx)}
                    >
                      Add Property Mapping
                    </Button>
                  </div>
                </div>
              ))}
              <Button 
                variant="secondary" 
                icon="plus" 
                onClick={() => model.onAddSourceThing()}
              >
                Connect Another Sensor
              </Button>
            </div>

            <div className={styles.dynamicSection} style={{marginTop: '20px'}}>
              <Label style={{fontSize: '14px', color: '#5794f2', marginBottom: '10px'}}>3. Output Events (Results)</Label>
              {state.targetEvents.map((te, i) => (
                <div key={i} className={styles.itemBox}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
                    <div style={{flex: 1}}>
                      <Field label="Kafka Topic">
                        <Input 
                          placeholder="e.g. alerts.critical" 
                          value={te.topic} 
                          onChange={(e) => model.onTargetEventChange(i, 'topic', e.currentTarget.value)} 
                        />
                      </Field>
                      <Field label="Event Type Name">
                        <Input 
                          placeholder="e.g. HIGH_TEMP" 
                          value={te.event_type} 
                          onChange={(e) => model.onTargetEventChange(i, 'event_type', e.currentTarget.value)} 
                        />
                      </Field>
                    </div>
                    <IconButton 
                      aria-label="Remove event" 
                      name="trash-alt" 
                      style={{marginLeft: '10px'}} 
                      onClick={() => model.onRemoveTargetEvent(i)} 
                    />
                  </div>
                </div>
              ))}
              <Button 
                variant="secondary" 
                icon="rss" 
                onClick={() => model.onAddTargetEvent()}
              >
                Add Output Event
              </Button>
            </div>

            <Box marginTop={3}>
              <Button 
                variant="primary" 
                size="lg" 
                disabled={isFormInvalid || state.isLoading} 
                onClick={() => model.handleCreateAutomation()} 
                style={{width: '100%'}}
              >
                {state.isLoading ? 'Deploying Logic...' : 'Create Pipeline'}
              </Button>
            </Box>
          </div>
        </div>

        {/* COLUMN 2: REGISTRY & INSIGHTS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* REGISTRY */}
          <div className={styles.sectionContainer} style={{ flex: 1, minHeight: 0 }}>
            <div className={styles.sectionHeader}>
              <Icon name="list-ul" size="xl" /> Pipelines
            </div>
            <div className={styles.scrollContainer} style={{ padding: '4px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                {state.automations.length > 0 ? (
                  state.automations.map((auto) => (
                    <div 
                      key={auto.id} 
                      onClick={() => model.onSelectAutomation(auto)} 
                      className={styles.cardWrapper} 
                      style={{ width: '100%', maxWidth: '400px' }}
                    >
                      <Card 
                        isSelected={state.selectedAutomation?.id === auto.id}
                      >
                        <Card.Heading>{auto.name}</Card.Heading>
                        <Card.Meta>
                          <Stack direction="row" alignItems="center" gap={1}>
                            <Badge 
                              text={auto.status.toUpperCase()} 
                              color={auto.status === 'active' ? 'green' : 'orange'} 
                            />
                            <span style={{fontSize: '12px', color: 'gray'}}>{auto.cron_expression}</span>
                          </Stack>
                        </Card.Meta>
                      </Card>
                    </div>
                  ))
                ) : (
                  <div className={styles.emptyState} style={{ height: '100px' }}>
                    <p>No pipelines found.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* LOGS */}
          <div className={styles.sectionContainer} style={{ flex: 1 }}>
            <div className={styles.sectionHeader}>
              <Icon name="history" size="xl" /> Execution History
            </div>
            <div className={styles.scrollContainer} style={{maxHeight: '400px'}}>
              {state.executions.length > 0 ? (
                state.executions.map((exe, i) => (
                  <div key={i} className={styles.executionRow}>
                    <div style={{display: 'flex', justifyContent: 'space-between'}}>
                      <strong>{exe.job_name}</strong>
                      <Badge text={exe.status} color={exe.status === 'Succeeded' ? 'green' : 'red'} />
                    </div>
                    <div style={{fontSize: '11px', color: 'gray'}}>{new Date(exe.start_time).toLocaleString()}</div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No executions yet for this pipeline.</div>
              )}
            </div>
          </div>

        </div>

        {/* COLUMN 3: LIVE INSIGHT */}
        <div className={styles.sectionContainer}>
          <div className={styles.sectionHeader}>
            <Icon name="info-circle" size="xl" /> Pipeline Details
          </div>
          {state.selectedAutomation ? (
            <div className={styles.scrollContainer}>
              <div className={styles.prettyBox} style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                  <IconButton 
                    aria-label="Delete pipeline" 
                    name="trash-alt" 
                    variant="destructive" 
                    size="sm"
                    onClick={() => model.handleDelete(state.selectedAutomation.id)} 
                  />
                </div>

                <div style={{ textAlign: 'center', marginBottom: '15px', paddingRight: '30px', paddingLeft: '30px' }}>
                  <h4 style={{ margin: 0, color: '#8e8e8e', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Selected Pipeline</h4>
                  <h3 style={{ margin: '5px 0 0 0', fontSize: '18px' }}>{state.selectedAutomation.name}</h3>
                </div>
                
                <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'center' }}>
                  <Stack direction="row" gap={2} justifyContent="center">
                    <Button 
                      variant="primary" 
                      icon="play" 
                      onClick={() => model.handleTrigger(state.selectedAutomation.id)}
                      disabled={state.isActionLoading}
                    >
                      Run Now
                    </Button>
                    <Button 
                      variant="secondary" 
                      icon={state.selectedAutomation.status === 'active' ? 'pause' : 'play'} 
                      onClick={() => model.handleToggleStatus(state.selectedAutomation)}
                    >
                      {state.selectedAutomation.status === 'active' ? 'Pause Pipeline' : 'Resume Pipeline'}
                    </Button>
                  </Stack>
                </div>

                <div className={styles.detailRow}><strong>Unique ID:</strong> {state.selectedAutomation.id}</div>
                <div className={styles.detailRow}><strong>Scheduling:</strong> {state.selectedAutomation.cron_expression}</div>
                <div className={styles.detailRow}><strong>Attached AI:</strong> <Badge text={state.selectedAutomation.ml_model} color="blue" /></div>
              </div>

              <Box marginTop={4}>
                <Label style={{fontSize: '18px', marginBottom: '15px'}}>Data Mapping Architecture</Label>
                {Object.entries(state.selectedAutomation.source_things).map(([urn, maps]: [string, any]) => (
                  <div key={urn} className={styles.detailBox}>
                    <div style={{color: '#5794f2', fontWeight: 'bold', fontSize: '15px', marginBottom: '8px'}}>{urn}</div>
                    {maps.map((m: any, i: number) => (
                      <div key={i} style={{fontSize: '15px', marginLeft: '15px', marginTop: '8px'}}>
                        • <span style={{color: '#ccc'}}>{m.property}</span> <Icon name="arrow-right" size="sm" style={{margin: '0 8px'}} /> <Badge text={m.mapping_key} color="orange" style={{fontSize: '13px'}} />
                      </div>
                    ))}
                  </div>
                ))}
              </Box>

              <Box marginTop={4}>
                <Label style={{fontSize: '18px', marginBottom: '15px'}}>Event Distribution</Label>
                {state.selectedAutomation.target_events.map((te: any, i: number) => (
                  <div key={i} className={styles.detailBox}>
                    <div style={{fontWeight: 'bold', fontSize: '16px', marginBottom: '6px'}}>{te.topic}</div>
                    <div style={{fontSize: '14px', color: 'gray'}}>{te.event_type}</div>
                  </div>
                ))}
              </Box>
            </div>
          ) : (
            <div className={styles.emptyState}>
              <Icon name="arrow-left" size="xl" />
              <p>Select a pipeline to inspect or control it.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
