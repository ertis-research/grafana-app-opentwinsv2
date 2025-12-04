import React from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { Field, Input, Button, Collapse, TextArea, Stack, Switch, RadioButtonGroup,CodeEditor } from '@grafana/ui';
import { PluginPage } from '@grafana/runtime';
import { createOrUpdateTwinService } from "../../services/ThingsService";

import { FormData, TypeSelectProps } from "../types/typesForm"
import { CodeEditorField } from "../types/CodeEditorField"

export function TwinsForm() {
  const { control, handleSubmit, watch, setValue, getValues } = useForm<FormData>({
    defaultValues: {
      "@context": "",
      id: "",
      title: "",
      description: "",
      properties: {}, 
      actions: {},    
      events: {},     
      links: [],
      "otv2:subscribedEvents": [],      
      "otv2:rules": {}
    },
  });

  // Abrir seccion de la propiedad
  const [openSection, setOpenSection] = React.useState<string | null>(null);
  // Tabs
  const [selectedTab, setSelectedTab] = React.useState("form");
  const [manualJson, setManualJson] = React.useState("");
  const [jsonError, setJsonError] = React.useState<string | null>(null);

  // field-array
  const { fields: links, append: appendLink, remove: removeLink } = useFieldArray({ control, name: 'links' });
  const { fields: subscribedEventsFields, append: appendSubscribedEvent, remove: removeSubscribedEvent } = useFieldArray({ control, name: 'otv2:subscribedEvents' });


  // Nombres propiedades, Para que este esperando cuando 
  const watchedProperties = watch("properties") || {};
  const watchedActions = watch("actions") || {};
  const watchedEvents = watch("events") || {};
  const watchedLinks = watch("links") || [];
  const watchedSubscribedEvents  = watch("otv2:subscribedEvents") || [];

  const formValues = watch();

  // const onSubmit = data => {
  //   console.log('Enviado:', data);
  // };

  const onSubmit = async (data: any) => {
    try {
      console.log("Enviando al backend:", data);

      const result = await createOrUpdateTwinService(data);

      console.log("Respuesta del backend:", result);

      alert("Twin creado correctamente");
    } catch (error) {
      console.error("Error enviando el Twin:", error);
      alert("Error al enviar.");
    }
  };




  // Comprobar si se envia bien el json manual
  const handleManualJsonSubmit = () => {
    try {
      setJsonError(null);

      const parsed = JSON.parse(manualJson);

      console.log("JSON enviado manualmente:", parsed);

      alert("JSON enviado correctamente");
    } catch (err) {
      setJsonError("El JSON no es válido. Revísalo.");
    }
  };



  
  
  const addProperty = () => {
    const key = `property_${Date.now()}`;
    setValue(`properties.${key}` as any, { title: "", observable: false, description: "" });
    setOpenSection(key as any);
  };

  const addAction = () => {
    const key = `action_${Date.now()}`;
    setValue(`actions.${key}` as any, { title: "", input: { type: "" }, output: { type: "" }, safe: false, idempotent: false, synchronous: false });
    setOpenSection(key as any);
  };

  const addEvent = () => {
    const key = `event_${Date.now()}`;
    setValue(`events.${key}` as any, { title: "", subscription: { type: "" }});
    setOpenSection(key as any);
  };

  const addLink = () => {
    appendLink({ title: "", href: "", type: "", rel: "", anchor: "", sizes: "", hreflang: "" });
  };

  const addSubscribedEvents = () => {
    appendSubscribedEvent({ "otv2:event":"", "otv2:type":"", "otv2:source":[], "otv2:autoEmitState": false  });
  };

  const addRule = () => {
  const rules = getValues("otv2:rules") || {};
  let base = "newRule";
  let name = base;
  let counter = 1;

  while (rules[name]) {
    name = `${base}${counter++}`;
  }

  setValue(`otv2:rules.${name}`, {
    "otv2:if": "",
    "otv2:then": "",
  });
};

  const renameRuleKey = (oldKey: string, newKey: string) => {
    newKey = newKey.trim();
    if (!newKey) return;

    const rules = getValues("otv2:rules") || {};

    if (newKey === oldKey) return;
    if (rules[newKey]) return;

    const current = rules[oldKey];
    delete rules[oldKey];
    rules[newKey] = current;

    setValue("otv2:rules", { ...rules });
  };





  // Cambiar el nombre de cada propiedad en base al title
  // const renameKeyInMap = (mapName, oldKey, newKey) => {
  //   if (!newKey || newKey.trim() === "") return false;
  //   newKey = newKey.trim();
  //   const all = getValues(mapName) || {};
  //   if (oldKey === newKey) return true;
  //   if (all[newKey]) return false;
  //   const value = all[oldKey];
  //   if (!value) return false;
  //   delete all[oldKey];
  //   all[newKey] = { ...value };
  //   setValue(mapName, { ...all });
  //   return true;
  // };


  // Boton select, para que no haya tanta redundancia
  const TypeSelect:  React.FC<TypeSelectProps> = ({ value, onChange }) => (
    <select
      className="gf-form-input"
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Select type...</option>
      <option value="object">object</option>
      <option value="array">array</option>
      <option value="string">string</option>
      <option value="number">number</option>
      <option value="integer">integer</option>
      <option value="boolean">boolean</option>
      <option value="null">null</option>
    </select>
  );

  return (
    <PluginPage>
      <Stack gap={3} direction="column">
        <h2>Create new Twin</h2>

        {/* Tabs */}
        <RadioButtonGroup
          options={[
            { label: "Formulario", value: "form" },
            { label: "JSON", value: "other" },
          ]}
          value={selectedTab}
          onChange={(v) => setSelectedTab(v!)}
        />

        {/* Formulario dentro del tabs */}
        {selectedTab === "form" && (
          <div style={{ display: 'flex', gap: '30px' }}>
            <div style={{ flex: 3, minWidth: 0 }}>
              <form onSubmit={handleSubmit(onSubmit)}>
                <Stack gap={4} direction="column">

                  {/* Identification */}
                  <div className="panel-container">
                    <h3>Identification</h3>
                    <Stack gap={2} direction="column">
                      <Field label="@context" required>
                        <Input
                          value={getValues("@context") || ""}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => //El visual da error con esto, asi que esto elimina el error y hace que TypeScript sepa que e.target es un input.
                            setValue("@context", e.target.value)
                          }
                        />
                      </Field>
                      <Field label="Id" required>
                        <Input
                          value={getValues("id") || "urn:"}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            setValue("id", e.target.value)
                          }                        
                        />
                      </Field>
                    </Stack>
                  </div>

                  {/* Information */}
                  <div className="panel-container">
                    <h3>Information</h3>
                    <Stack gap={2} direction="column">
                      <Field label="Name">
                        <Input
                          value={getValues("title") || ""}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            setValue("title", e.target.value)
                          }
                        />
                      </Field>
                      <Field label="Description">
                        <Input
                          value={getValues("description") || ""}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                            setValue("description", e.target.value)
                          }
                        />
                      </Field>
                    </Stack>
                  </div>

                  {/* Properties */}
                  <div className="panel-container">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3>Properties</h3>
                      <Button type="button" onClick={addProperty}>+ Add Property</Button>
                    </div>

                    {Object.entries(watchedProperties).length === 0 && (
                      <div style={{ padding: '8px 0', color: '#666' }}>No properties yet</div>
                    )}

                    {Object.entries(watchedProperties).map(([key, prop], index) => (
                      <Collapse
                        key={key}
                        label={(prop?.title?.trim()) || `Property ${index + 1}`}
                        isOpen={openSection === key}
                        onToggle={() => setOpenSection(openSection === key ? null : key)}
                      >
                        <Stack gap={2} direction="column">
                          <Field label="title" required>
                            <Input
                              value={prop?.title ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`properties.${key}.title`, e.target.value)}
                            />
                          </Field>

                          <Field label="Type" required>
                            <TypeSelect
                              value={prop?.type}
                              onChange={(val) => setValue(`properties.${key}.type`, val)}
                            />
                          </Field>

                          <Field label="Observable">
                            <Switch
                              checked={!!prop?.observable}
                              onChange={() => {
                                const current = getValues(`properties.${key}.observable`);
                                setValue(`properties.${key}.observable`, !current);
                              }}
                            />
                          </Field>

                          <Field label="Description">
                            <TextArea
                              value={prop?.description ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setValue(`properties.${key}.description`, e.target.value)}
                            />
                          </Field>

                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() => {
                              const all = getValues("properties") || {};
                              delete all[key];
                              setValue("properties", { ...all });
                              if (openSection === key) setOpenSection(null);
                            }}
                          >
                            Remove Property
                          </Button>
                        </Stack>
                      </Collapse>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="panel-container">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3>Actions</h3>
                      <Button type="button" onClick={addAction}>+ Add Action</Button>
                    </div>

                    {Object.entries(watchedActions).length === 0 && (
                      <div style={{ padding: '8px 0', color: '#666' }}>No actions yet</div>
                    )}

                    {Object.entries(watchedActions).map(([key, act], index) => (
                      <Collapse
                        key={key}
                        label={(act?.title?.trim()) || `Action ${index + 1}`}
                        isOpen={openSection === key}
                        onToggle={() => setOpenSection(openSection === key ? null : key)}
                      >
                        <Stack gap={2} direction="column">
                          <Field label="title" required>
                            <Input
                              value={act?.title ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`actions.${key}.title`, e.target.value)}
                            />
                          </Field>

                          <Field label="Input Type">
                            <TypeSelect
                              value={act?.input?.type}
                              onChange={(val) =>
                                setValue(`actions.${key}.input`, { type: val })
                              }
                            />
                          </Field>

                          <Field label="Output Type">
                            <TypeSelect
                              value={act?.output?.type}
                              onChange={(val) =>
                                setValue(`actions.${key}.output`, { type: val })
                              }
                            />
                          </Field>

                          <Field label="Safe">
                            <Switch
                              checked={!!act?.safe}
                              onChange={() => setValue(`actions.${key}.safe`, !act?.safe)}
                            />
                          </Field>

                          <Field label="Idempotent">
                            <Switch
                              checked={!!act?.idempotent}
                              onChange={() => setValue(`actions.${key}.idempotent`, !act?.idempotent)}
                            />
                          </Field>

                          <Field label="Synchronous">
                            <Switch
                              checked={!!act?.synchronous}
                              onChange={() => setValue(`actions.${key}.synchronous`, !act?.synchronous)}
                            />
                          </Field>

                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() => {
                              const all = getValues("actions") || {};
                              delete all[key];
                              setValue("actions", { ...all });
                              if (openSection === key) setOpenSection(null);
                            }}
                          >
                            Remove Action
                          </Button>
                        </Stack>
                      </Collapse>
                    ))}
                  </div>

                  {/* Events */}
                  <div className="panel-container">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3>Events</h3>
                      <Button type="button" onClick={addEvent}>+ Add Event</Button>
                    </div>

                    {Object.entries(watchedEvents).length === 0 && (
                      <div style={{ padding: '8px 0', color: '#666' }}>No events yet</div>
                    )}

                    {Object.entries(watchedEvents).map(([key, ev], index) => (
                      <Collapse
                        key={key}
                        label={(ev?.title?.trim()) || `Event ${index + 1}`}
                        isOpen={openSection === key}
                        onToggle={() => setOpenSection(openSection === key ? null : key)}
                      >
                        <Stack gap={2} direction="column">
                          <Field label="title" required>
                            <Input
                              value={ev?.title ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`events.${key}.title`, e.target.value)}
                            />
                          </Field>

                          <Field label="Subscription Type">
                            <TypeSelect
                              value={ev?.subscription?.type}
                              onChange={(val) =>
                                setValue(`events.${key}.subscription`, { type: val })
                              }
                            />
                          </Field>

                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() => {
                              const all = getValues("events") || {};
                              delete all[key];
                              setValue("events", { ...all });
                              if (openSection === key) setOpenSection(null);
                            }}
                          >
                            Remove Event
                          </Button>
                        </Stack>
                      </Collapse>
                    ))}
                  </div>

                  {/* Links */}
                  <div className="panel-container">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3>Links</h3>
                      <Button type="button" onClick={addLink}>+ Add Link</Button>
                    </div>

                    {links.map((field, index) => (
                      <Collapse
                        key={field.id}
                        label={watchedLinks?.[index]?.title?.trim() || `Link ${index + 1}`}
                        isOpen={openSection === `link-${index}`}
                        onToggle={() => setOpenSection(openSection === `link-${index}` ? null : `link-${index}`)}
                      >
                        <Stack gap={2} direction="column">
                          <Field label="title" required>
                            <Input
                              value={getValues(`links.${index}.title`) ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`links.${index}.title`, e.target.value)}
                            />
                          </Field>

                          <Field label="href" required>
                            <Input
                              value={getValues(`links.${index}.href`) ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`links.${index}.href`, e.target.value)}
                            />
                          </Field>

                          <Field label="type">
                            <Input
                              value={getValues(`links.${index}.type`) ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`links.${index}.type`, e.target.value)}
                            />
                          </Field>

                          <Field label="rel">
                            <Input
                              value={getValues(`links.${index}.rel`) ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`links.${index}.rel`, e.target.value)}
                            />
                          </Field>

                          <Field label="anchor">
                            <Input
                              value={getValues(`links.${index}.anchor`) ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`links.${index}.anchor`, e.target.value)}
                            />
                          </Field>

                          <Field label="sizes">
                            <Input
                              value={getValues(`links.${index}.sizes`) ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`links.${index}.sizes`, e.target.value)}
                            />
                          </Field>

                          <Field label="hreflang">
                            <Input
                              value={getValues(`links.${index}.hreflang`) ?? ""}
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(`links.${index}.hreflang`, e.target.value)}
                            />
                          </Field>

                          <Button type="button" variant="destructive" onClick={() => removeLink(index)}>
                            Remove Link 
                          </Button>
                        </Stack>
                      </Collapse>
                    ))}
                  </div>

                  {/* Subscribed Events */}
                  <div className="panel-container">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3>Subscribed Events</h3>
                      <Button type="button" onClick={addSubscribedEvents}>+ Add Subscribed Events</Button>
                    </div>

                    {subscribedEventsFields.map((field, index) => {
                      const current = watchedSubscribedEvents[index] || {};

                      return (
                        <Collapse
                          key={field.id}
                          label={current["otv2:event"]?.trim() || `Event ${index + 1}`}
                          isOpen={openSection === `sub-event-${index}`}
                          onToggle={() =>
                            setOpenSection(openSection === `sub-event-${index}` ? null : `sub-event-${index}`)
                          }
                        >
                          <Stack gap={2} direction="column">
                            {/* otv2:event */}
                            <Field label="otv2:event" required>
                              <Input
                                value={current["otv2:event"] ?? ""}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                  setValue(`otv2:subscribedEvents.${index}.["otv2:event"]`, e.target.value)
                                }
                              />
                            </Field>

                            {/* otv2:type */}
                            <Field label="otv2:type">
                              <Input
                                value={current["otv2:type"] ?? ""}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                  setValue(`otv2:subscribedEvents.${index}.["otv2:type"]`, e.target.value)
                                }
                              />
                            </Field>

                            {/* otv2:source */}
                            <Field label="otv2:source">
                              <Input
                                value={
                                  Array.isArray(current["otv2:source"])
                                    ? current["otv2:source"]!.join(", ")
                                    : ""
                                }
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                                  setValue(
                                    `otv2:subscribedEvents.${index}.["otv2:source"]`,
                                    e.target.value.split(",").map((s) => s.trim())
                                  )
                                }
                              />
                            </Field>

                            {/* otv2:autoEmitState */}
                            <Field label="otv2:autoEmitState">
                              <Switch
                                checked={!!current["otv2:autoEmitState"]}
                                onChange={() =>
                                  setValue(
                                    `otv2:subscribedEvents.${index}.["otv2:autoEmitState"]`,
                                    !current["otv2:autoEmitState"]
                                  )
                                }
                              />
                            </Field>

                            <Button type="button" variant="destructive" onClick={() => removeSubscribedEvent(index)}>
                              Remove Event
                            </Button>
                          </Stack>
                        </Collapse>
                      );
                    })}
                  </div>

                  {/* Rules otv2:rules */}
                  <div className="panel-container">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3>Rules</h3>
                      <Button type="button" onClick={addRule}>+ Add Rule</Button>
                    </div>

                    {Object.entries(watch("otv2:rules") || {}).map(([ruleName, ruleData], index) => (
                      <Collapse
                        key={ruleName}
                        label={ruleName}
                        isOpen={openSection === `rule-${ruleName}`}
                        onToggle={() =>
                          setOpenSection(openSection === `rule-${ruleName}` ? null : `rule-${ruleName}`)
                        }
                      >
                        <Stack gap={2} direction="column">

                          {/* CAMBIAR NOMBRE DE LA KEY */}
                          <Field label="Rule name (key)">
                            <Input
                              defaultValue={ruleName}
                              onBlur={(e) => renameRuleKey(ruleName, e.target.value)}
                            />
                          </Field>

                          
                          {/* otv2:if - USAMOS EL NUEVO COMPONENTE */}
                          <CodeEditorField
                            label="otv2:if"
                            name={`otv2:rules.${ruleName}.otv2:if`} // El nombre del campo en RHF
                            initialValue={ruleData["otv2:if"]} // El valor del formulario (Objeto)
                            setValue={setValue} // La función de React Hook Form
                          />

                          {/* otv2:then - USAMOS EL NUEVO COMPONENTE */}
                          <CodeEditorField
                            label="otv2:then"
                            name={`otv2:rules.${ruleName}.otv2:then`} // El nombre del campo en RHF
                            initialValue={ruleData["otv2:then"]} // El valor del formulario (Objeto)
                            setValue={setValue} // La función de React Hook Form
                          />


                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() => {
                              const rules = getValues("otv2:rules");
                              delete rules[ruleName];
                              setValue("otv2:rules", { ...rules });
                            }}
                          >
                            Remove Rule
                          </Button>
                        </Stack>
                      </Collapse>
                    ))}
                  </div>




                  <Button type="submit" variant="primary">Create Twin</Button>
                </Stack>
              </form>
            </div>

            {/* JSON Preview */}
            <div style={{ flex: 2 }}>
              <h3>Preview JSON</h3>
              <TextArea readOnly value={JSON.stringify(formValues, null, 2)} style={{ width: '100%', minHeight: '600px' }} />
            </div>
          </div>
        )}

        {/* Insertar formulario manual dentro del tabs */}
        {selectedTab === "other" && (
          <div style={{ maxWidth: "900px" }}>
            <h3>Enviar JSON Manual</h3>

            <div style={{ marginTop: "20px" }}>
              <Field label="JSON Input">
                <TextArea
                  value={manualJson}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setManualJson(e.target.value)}
                  placeholder="Pegue aquí un JSON válido..."
                  rows={20}
                  style={{ width: "100%" }}
                />
              </Field>
            </div>

            {jsonError && (
              <div style={{ color: "red", marginTop: "10px", fontWeight: "bold" }}>
                {jsonError}
              </div>
            )}

            <Button
              variant="primary"
              style={{ marginTop: "20px" }}
              onClick={handleManualJsonSubmit}
            >
              Enviar JSON
            </Button>
          </div>
        )}

      </Stack>
    </PluginPage>
  );
}
