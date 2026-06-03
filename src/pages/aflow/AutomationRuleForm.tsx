import React, { useState, useEffect } from 'react';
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
import { GrafanaTheme2 } from '@grafana/data';
import { css } from '@emotion/css';
import { opentrackService, PropertyMapping, TargetEvent } from '../../services/opentrackService';
import { mlService } from '../../services/mlServices';
import { twinsService } from '../../services/twinsService';

interface SourceThingUI {
  id: string; 
  mappings: PropertyMapping[];
}

export const AutomationRuleForm: React.FC = () => {
  const styles = useStyles2(getStyles);

  // --- Form States ---
  const [name, setName] = useState('');
  const [cron, setCron] = useState('');
  const [selectedModel, setSelectedModel] = useState<ComboboxOption<string> | null>(null);
  const [sourceThings, setSourceThings] = useState<SourceThingUI[]>([]);
  const [targetEvents, setTargetEvents] = useState<TargetEvent[]>([]);
  
  // --- Data States ---
  const [automations, setAutomations] = useState<any[]>([]);
  const [selectedAutomation, setSelectedAutomation] = useState<any>(null);
  const [executions, setExecutions] = useState<any[]>([]);
  const [thingOptions, setThingOptions] = useState<Array<ComboboxOption<string>>>([]);
  const [modelOptions, setModelOptions] = useState<Array<ComboboxOption<string>>>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);

  const loadAllInitialData = async () => {
    try {
      const results = await Promise.allSettled([
        opentrackService.listThings(),
        mlService.listModels(),
        opentrackService.listAutomations(),
        twinsService.getTwins({ page: 1, pageSize: 100 })
      ]);
      
      const [thingsRes, modelsRes, autosRes, twinsRes] = results;

      // 1. Handling Things (Sensors)
      let thingOpts: Array<ComboboxOption<string>> = [];
      if (thingsRes.status === 'fulfilled' && Array.isArray(thingsRes.value)) {
        thingOpts = thingsRes.value.map((t: any) => ({ label: String(t.title || t.id || t), value: String(t.id || t) }));
      }
      
      // Fallback to twins if opentrack fails or returns empty
      if (thingOpts.length === 0 && twinsRes.status === 'fulfilled' && twinsRes.value?.items) {
        thingOpts = twinsRes.value.items.map((i: any) => ({ label: i.thingId, value: i.thingId }));
      }

      setThingOptions(thingOpts);

      // 2. Handling Models
      if (modelsRes.status === 'fulfilled') {
        const modelsData = modelsRes.value;
        let allModels: string[] = [];
        
        if (Array.isArray(modelsData)) {
          allModels = modelsData.map(m => m.inferred_model_name || m.model_slug || m.name || String(m));
        } else if (modelsData && typeof modelsData === 'object') {
          const extractNames = (arr: any) => {
            if (!Array.isArray(arr)) { return []; }
            return arr.map((m) => {
              if (typeof m === 'string') { return m; }
              return m.inferred_model_name || m.model_slug || m.name || String(m);
            });
          };
          const configured = extractNames(modelsData.configured_models);
          const discovered = extractNames(modelsData.discovered_models);
          const recentlyRouted = extractNames(modelsData.recently_routed_models);
          allModels = [...new Set([...configured, ...discovered, ...recentlyRouted])];
        }
        
        // Final fallback if empty
        if (allModels.length === 0) { allModels = ['anomaly-detector', 'linear-regression', 'random-forest']; }
        
        setModelOptions(allModels.map(name => ({ label: name, value: name })));
      } else {
        // Hard fallback for development/demo
        setModelOptions([
          { label: 'anomaly-detector', value: 'anomaly-detector' },
          { label: 'linear-regression', value: 'linear-regression' }
        ]);
      }

      // 3. Handling Automations
      if (autosRes.status === 'fulfilled') {
        const automationsData = autosRes.value;
        setAutomations(Array.isArray(automationsData) ? automationsData : []);
        if (Array.isArray(automationsData) && automationsData.length > 0 && !selectedAutomation) {
          setSelectedAutomation(automationsData[0]);
        }
      }
    } catch (err) {
      console.error('Unexpected error loading initial data:', err);
    }
  };

  const loadExecutions = async (id: number) => {
    try {
      const data = await opentrackService.getExecutions(id);
      setExecutions(data);
    } catch (err) {
      console.error('Error loading executions:', err);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAllInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedAutomation?.id) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadExecutions(selectedAutomation.id);
    }
  }, [selectedAutomation]);

  // --- Handlers ---
  const handleCreateAutomation = async () => {
    setIsLoading(true);
    setMessage(null);

    const source_things_record: Record<string, PropertyMapping[]> = {};
    sourceThings.forEach(thing => {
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
      setMessage({ type: 'success', text: 'IIoT Rule created successfully!' });
      resetForm();
      const updatedList = await opentrackService.listAutomations();
      setAutomations(updatedList);
      setSelectedAutomation(result);
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to create rule. Verify your parameters.' });
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setCron('');
    setSourceThings([]);
    setTargetEvents([]);
    setSelectedModel(null);
  };

  const handleTrigger = async (id: number) => {
    setIsActionLoading(true);
    try {
      await opentrackService.triggerAutomation(id);
      setMessage({ type: 'success', text: 'Manual execution triggered!' });
      loadExecutions(id);
    } catch (err) {
      setMessage({ type: 'error', text: 'Trigger failed.' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleToggleStatus = async (auto: any) => {
    const newStatus = auto.status === 'active' ? 'paused' : 'active';
    try {
      await opentrackService.updateStatus(auto.id, newStatus);
      const updatedList = await opentrackService.listAutomations();
      setAutomations(updatedList);
      setSelectedAutomation({ ...auto, status: newStatus });
    } catch (err) {
      console.error('Status update failed');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this rule?')) {return;}
    try {
      await opentrackService.deleteAutomation(id);
      const updatedList = await opentrackService.listAutomations();
      setAutomations(updatedList);
      setSelectedAutomation(updatedList[0] || null);
    } catch (err) {
      console.error('Delete failed');
    }
  };

  const isFormInvalid = !name || !cron || !selectedModel || sourceThings.length === 0;

  return (
    <div className={styles.wrapper}>
      {/* HEADER */}
      <div className={styles.topHeader}>
        <div>
          <h1 style={{ margin: 0, fontSize: '28px' }}>IIoT Smart Logic Designer</h1>
          <span style={{ color: 'gray' }}>Connect your IoT devices with AI intelligence automatically.</span>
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
            {message && <Alert title={message.text} severity={message.type} onRemove={() => setMessage(null)} style={{marginBottom: '15px'}} />}
            
            <FieldSet label="1. General Identity">
              <Field label="Rule Name" description="Give a clear name to this automation task.">
                <Input value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder="e.g. Temperature Monitor" />
              </Field>
              <Field label="Schedule (Cron)" description="Frequency (e.g. */5 * * * *)">
                <Input value={cron} onChange={(e) => setCron(e.currentTarget.value)} placeholder="*/5 * * * *" />
              </Field>
              <Field label="Intelligence Model" description="Select the AI brain to use">
                <Combobox
                  options={modelOptions}
                  value={selectedModel}
                  onChange={(val: ComboboxOption<string> | null) => setSelectedModel(val)}
                />
              </Field>
            </FieldSet>

            <div className={styles.dynamicSection}>
              <Label style={{fontSize: '14px', color: '#5794f2', marginBottom: '10px'}}>2. Input Sensors (Data Sources)</Label>
              {sourceThings.map((thing, tIdx) => (
                <div key={tIdx} className={styles.itemBox}>
                  <div style={{marginBottom: '10px'}}>
                    <Stack direction="row" alignItems="flex-end" justifyContent="space-between">
                      <div style={{flex: 1}}>
                        <Field label="Choose Thing">
                          <Combobox
                            options={thingOptions}
                            value={thingOptions.find(o => o.value === thing.id)}
                            onChange={(val: ComboboxOption<string> | null) => {
                              const next = [...sourceThings]; next[tIdx].id = val?.value || ''; setSourceThings(next);
                            }}
                          />
                        </Field>
                      </div>
                      <IconButton aria-label="Remove thing" name="trash-alt" variant="destructive" onClick={() => setSourceThings(sourceThings.filter((_, i) => i !== tIdx))} />
                    </Stack>
                  </div>
                  <div style={{marginLeft: '15px', borderLeft: '2px solid #333', paddingLeft: '15px'}}>
                    {thing.mappings.map((m, mIdx) => (
                      <div key={mIdx} style={{marginTop: '15px', padding: '10px', background: 'rgba(255,255,255,0.03)', borderRadius: '4px'}}>
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
                          <div style={{flex: 1}}>
                            <Field label="Sensor Property">
                              <Input placeholder="e.g. temp" value={m.property} onChange={(e) => {
                                const next = [...sourceThings]; next[tIdx].mappings[mIdx].property = e.currentTarget.value; setSourceThings(next);
                              }} />
                            </Field>
                            <Field label="Mapping Key (v1, v2...)">
                              <Input placeholder="e.g. v1" value={m.mapping_key} onChange={(e) => {
                                const next = [...sourceThings]; next[tIdx].mappings[mIdx].mapping_key = e.currentTarget.value; setSourceThings(next);
                              }} />
                            </Field>
                          </div>
                          <IconButton aria-label="Remove mapping" name="times" size="sm" style={{marginLeft: '10px'}} onClick={() => {
                            const next = [...sourceThings]; next[tIdx].mappings.splice(mIdx, 1); setSourceThings(next);
                          }} />
                        </div>
                      </div>
                    ))}
                    <Button variant="secondary" size="sm" icon="plus" style={{marginTop: '10px'}} onClick={() => {
                       const next = [...sourceThings]; next[tIdx].mappings.push({ property: '', mapping_key: '' }); setSourceThings(next);
                    }}>Add Property Mapping</Button>
                  </div>
                </div>
              ))}
              <Button variant="secondary" icon="plus" onClick={() => setSourceThings([...sourceThings, { id: '', mappings: [] }])}>Connect Another Sensor</Button>
            </div>

            <div className={styles.dynamicSection} style={{marginTop: '20px'}}>
              <Label style={{fontSize: '14px', color: '#5794f2', marginBottom: '10px'}}>3. Output Events (Results)</Label>
              {targetEvents.map((te, i) => (
                <div key={i} className={styles.itemBox}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
                    <div style={{flex: 1}}>
                      <Field label="Kafka Topic">
                        <Input placeholder="e.g. alerts.critical" value={te.topic} onChange={(e) => {
                          const next = [...targetEvents]; next[i].topic = e.currentTarget.value; setTargetEvents(next);
                        }} />
                      </Field>
                      <Field label="Event Type Name">
                        <Input placeholder="e.g. HIGH_TEMP" value={te.event_type} onChange={(e) => {
                          const next = [...targetEvents]; next[i].event_type = e.currentTarget.value; setTargetEvents(next);
                        }} />
                      </Field>
                    </div>
                    <IconButton aria-label="Remove event" name="trash-alt" style={{marginLeft: '10px'}} onClick={() => setTargetEvents(targetEvents.filter((_, idx) => idx !== i))} />
                  </div>
                </div>
              ))}
              <Button variant="secondary" icon="rss" onClick={() => setTargetEvents([...targetEvents, { topic: '', event_type: '' }])}>Add Output Event</Button>
            </div>

            <Box marginTop={3}>
              <Button variant="primary" size="lg" disabled={isFormInvalid || isLoading} onClick={handleCreateAutomation} style={{width: '100%'}}>
                {isLoading ? 'Deploying Logic...' : 'Activate Smart Rule'}
              </Button>
            </Box>
          </div>
        </div>

        {/* COLUMN 2: REGISTRY & INSIGHTS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* REGISTRY */}
          <div className={styles.sectionContainer} style={{ flex: 1, minHeight: 0 }}>
            <div className={styles.sectionHeader}>
              <Icon name="list-ul" size="xl" /> Active Rules Registry
            </div>
            <div className={styles.scrollContainer} style={{ padding: '4px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                {automations.length > 0 ? (
                  automations.map((auto) => (
                    <div key={auto.id} onClick={() => setSelectedAutomation(auto)} className={styles.cardWrapper} style={{ width: '100%', maxWidth: '400px' }}>
                      <Card 
                        isSelected={selectedAutomation?.id === auto.id}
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
                    <p>No active rules found.</p>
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
              {executions.length > 0 ? (
                executions.map((exe, i) => (
                  <div key={i} className={styles.executionRow}>
                    <div style={{display: 'flex', justifyContent: 'space-between'}}>
                      <strong>{exe.job_name}</strong>
                      <Badge text={exe.status} color={exe.status === 'Succeeded' ? 'green' : 'red'} />
                    </div>
                    <div style={{fontSize: '11px', color: 'gray'}}>{new Date(exe.start_time).toLocaleString()}</div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyState}>No executions yet for this rule.</div>
              )}
            </div>
          </div>

        </div>

        {/* COLUMN 3: LIVE INSIGHT */}
        <div className={styles.sectionContainer}>
          <div className={styles.sectionHeader}>
            <Icon name="info-circle" size="xl" /> Live Rule Insight
          </div>
          {selectedAutomation ? (
            <div className={styles.scrollContainer}>
              <div className={styles.prettyBox} style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', top: '10px', right: '10px' }}>
                  <IconButton 
                    aria-label="Delete automation" 
                    name="trash-alt" 
                    variant="destructive" 
                    size="sm"
                    onClick={() => handleDelete(selectedAutomation.id)} 
                  />
                </div>

                <div style={{ textAlign: 'center', marginBottom: '15px', paddingRight: '30px', paddingLeft: '30px' }}>
                  <h4 style={{ margin: 0, color: '#8e8e8e', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Active Rule</h4>
                  <h3 style={{ margin: '5px 0 0 0', fontSize: '18px' }}>{selectedAutomation.name}</h3>
                </div>
                
                <div style={{ marginBottom: '20px', display: 'flex', justifyContent: 'center' }}>
                  <Stack direction="row" gap={2} justifyContent="center">
                    <Button 
                      variant="primary" 
                      icon="play" 
                      onClick={() => handleTrigger(selectedAutomation.id)}
                      disabled={isActionLoading}
                    >
                      Run Now
                    </Button>
                    <Button 
                      variant="secondary" 
                      icon={selectedAutomation.status === 'active' ? 'pause' : 'play'} 
                      onClick={() => handleToggleStatus(selectedAutomation)}
                    >
                      {selectedAutomation.status === 'active' ? 'Pause Rule' : 'Resume Rule'}
                    </Button>
                  </Stack>
                </div>

                <div className={styles.detailRow}><strong>Unique ID:</strong> {selectedAutomation.id}</div>
                <div className={styles.detailRow}><strong>Scheduling:</strong> {selectedAutomation.cron_expression}</div>
                <div className={styles.detailRow}><strong>Attached AI:</strong> <Badge text={selectedAutomation.ml_model} color="blue" /></div>
              </div>

              <Box marginTop={4}>
                <Label style={{fontSize: '18px', marginBottom: '15px'}}>Data Mapping Architecture</Label>
                {Object.entries(selectedAutomation.source_things).map(([urn, maps]: [string, any]) => (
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
                {selectedAutomation.target_events.map((te: any, i: number) => (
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
              <p>Select a rule to analyze or control it.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  wrapper: css`
    padding: ${theme.spacing(3)};
    background: ${theme.colors.background.secondary};
    border-radius: ${theme.shape.radius.default};
    height: 100%;
  `,
  topHeader: css`
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: ${theme.spacing(3)};
    
    @media (max-width: 800px) {
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
  `,
  statusBadge: css`
    padding: 8px 16px;
    border-radius: 20px;
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.strong};
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: bold;
  `,
  mainGrid: css`
    display: grid;
    grid-template-columns: 1.2fr 1fr 1.2fr;
    gap: 24px;
    height: calc(100vh - 220px);
    min-height: 600px;

    @media (max-width: 1200px) {
      grid-template-columns: 1fr 1fr;
      height: auto;
      min-height: unset;
    }

    @media (max-width: 800px) {
      grid-template-columns: 1fr;
    }
  `,
  sectionContainer: css`
    background: ${theme.colors.background.primary};
    border: 1px solid ${theme.colors.border.weak};
    border-radius: ${theme.shape.radius.default};
    padding: ${theme.spacing(2)};
    display: flex;
    flex-direction: column;
    overflow: hidden;
    
    @media (max-width: 1200px) {
      min-height: 500px;
    }
  `,
  sectionHeader: css`
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 28px;
    font-weight: 600;
    color: ${theme.colors.primary.text};
    margin-bottom: ${theme.spacing(2)};
    padding-bottom: ${theme.spacing(2)};
    border-bottom: 3px solid ${theme.colors.primary.border};
  `,
  scrollContainer: css`
    flex: 1;
    overflow-y: auto;
    padding-right: 12px;
    
    @media (max-width: 1200px) {
      max-height: 800px;
    }
  `,
  dynamicSection: css`
    margin-top: 30px;
    padding-top: 24px;
    border-top: 1px solid ${theme.colors.border.weak};
  `,
  itemBox: css`
    border: 2px dashed ${theme.colors.border.medium};
    padding: 20px;
    margin-bottom: 20px;
    border-radius: 12px;
    background: rgba(128, 128, 128, 0.03);
  `,
  cardWrapper: css`
    cursor: pointer;
    margin-bottom: 12px;
    transition: transform 0.1s;
    &:hover { transform: scale(1.02); }
  `,
  prettyBox: css`
    padding: ${theme.spacing(3)};
    background: ${theme.colors.background.secondary};
    border-radius: ${theme.shape.radius.default};
    border-left: 6px solid ${theme.colors.primary.main};
    margin-bottom: 24px;
    box-shadow: ${theme.shadows.z1};
  `,
  detailRow: css`
    margin-bottom: 14px;
    font-size: 16px;
  `,
  detailBox: css`
    background: rgba(128, 128, 128, 0.1);
    padding: 24px;
    margin-bottom: 20px;
    border-radius: 12px;
    border: 1px solid ${theme.colors.border.medium};
  `,
  executionRow: css`
    padding: 18px;
    border-bottom: 1px solid ${theme.colors.border.weak};
    font-size: 16px;
    &:last-child { border-bottom: none; }
  `,
  emptyState: css`
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: ${theme.colors.text.disabled};
    text-align: center;
    gap: 10px;
  `,
});
