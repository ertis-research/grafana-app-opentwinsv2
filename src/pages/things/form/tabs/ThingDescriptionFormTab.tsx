import React from "react"
import { Field, TextArea } from "@grafana/ui"
import { SceneComponentProps } from "@grafana/scenes"
import { ThingFormScene } from "../ThingFormScene"

export const TextFormTab: React.FC<{ model: any }> = ({ model }: SceneComponentProps<ThingFormScene>) => {
    const {error, jsonString} = model.useState();

    return (<>
        <Field
            style={{minHeight: "0",
                height: '100%'
            }}
            label="Thing Description (JSON format)"
            children={<div>
                {error && (
                    <div style={{ color: '#e02f44', backgroundColor: 'rgba(224, 47, 68, 0.1)', padding: '8px', borderRadius: '4px', fontSize: '13px', marginBottom: '8px' }}>
                        {error}
                    </div>
                )}
                
                <TextArea
                    value={jsonString}
                    onChange={(e) => model.setJsonString(e.currentTarget.value)}
                    rows={20}
                    invalid={!!error}
                    style={{ fontFamily: 'monospace', fontSize: '13px', flexGrow: '1', flexBasis: '0' }}
                />
            </div>}
        />
    </>)
}