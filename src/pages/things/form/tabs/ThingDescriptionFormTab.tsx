import React from "react"
import { getThingFormStyles } from "../thingForm.styles"
import { TextArea, useStyles2 } from "@grafana/ui"
import { SceneComponentProps } from "@grafana/scenes"
import { ThingFormScene } from "../ThingFormScene"

export const TextFormTab: React.FC<{ model: any }> = ({ model }: SceneComponentProps<ThingFormScene>) => {
    const styles = useStyles2(getThingFormStyles)
    const {error, jsonString} = model.useState();

    return (<>
        <label className={styles.label}>Thing Description (JSON format)</label>
          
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
            style={{ fontFamily: 'monospace', fontSize: '13px', flexGrow: '1' }}
        />
    </>)
}