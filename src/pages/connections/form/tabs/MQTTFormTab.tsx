import { SceneComponentProps } from "@grafana/scenes"
import { ConnectionFormScene } from "../ConnectionFormScene"
import React, { useState } from "react"
import { ConnectionBaseTab, IncrementableListInputComponent } from "./ConnectionBaseTab"
import { Combobox, Field, Input, Select, useStyles2 } from "@grafana/ui"
import { getConnectionFormStyles } from "../connectionFormstyles"

export const MQTTFormTab: React.FC<{model: any}> = ({model}: SceneComponentProps<ConnectionFormScene>) => {
    
    const styles = useStyles2(getConnectionFormStyles);

    const allowedProtocols: string[] = ['tcp', 'ssl', 'tls', 'ws', 'wss', 'mqtt']

    const [urls, setUrls] = useState([{protocol: allowedProtocols[0], url: ""}])
    const [topics, setTopics] = useState(['']);

    const updateProtocol = (val: {protocol: string, url:string}, newProtocol: string) => {
        setUrls((prevUrls) => 
            prevUrls.map((item) => 
                item === val 
                    ? { ...item, protocol: newProtocol } 
                    : item
            )
        );
    }

    const updateUrl = (val: {protocol: string, url:string}, newUrl: string) => {
        setUrls((prevUrls) => 
            prevUrls.map((item) => 
                item === val 
                    ? { ...item, url: newUrl } 
                    : item
            )
        );
    }

    const formFields = {
        "urls": urls.map((item) => {
            return `${item.protocol}://${item.url}`
        }),
        "topics": topics,
        "client_id": "otv2"
    }
    
    
    return (<ConnectionBaseTab model={model} idPrefix={"urn:connections:mqtt:"} formFields={formFields  } additionalFields={{
        "MQTT specific fields": <>
            <Field
                label="Urls"
                description="The list of MQTT broker endpoints"
                children={<IncrementableListInputComponent<{protocol: string, url:string}>
                    value={urls}
                    setFunction={setUrls}
                    inputComponent={(val, func) => (
                        <div className={styles.multiForm}>
                            <div className={`${styles.leftSubInput} ${styles.smallerSubInput}`}>
                                <Combobox 
                                    options={allowedProtocols.map((protocol: string) => {return {label: protocol, value: protocol}})} 
                                    onChange={(e) => updateProtocol(val, e.value)} 
                                    value={val.protocol}/>
                            </div>
                            <div className={`${styles.rightSubInput} ${styles.biggerSubInput}`}>
                                <Input
                                    prefix="://"
                                    value={val.url}
                                    onChange={(e) => updateUrl(val, e.currentTarget.value)}
                                    required
                                />
                            </div>
                        </div>)}
                    defaultNewElement={{protocol: allowedProtocols[0], url: ""}}
                    notEmpty={true}
                />}
            />
            <Field
                label="Topics"
                description="The list of MQTT topics to get the messages from"
                children={
                    <IncrementableListInputComponent 
                        value={topics} 
                        setFunction={setTopics} 
                        inputComponent={(val, func) => (
                            <Input 
                                value={val} 
                                onChange={func} 
                                pattern="^(?:[^#+]+|\+)(?:\/(?:[^#+]+|\+))*(?:\/#)?$|^(?:#)$"
                                onInvalid={(e) => e.currentTarget.setCustomValidity("This field must be a well-formed MQTT topic.")}
                                onInput={(e) => e.currentTarget.setCustomValidity("")}
                                required/>
                        )} 
                        defaultNewElement="" notEmpty={true}/>
                }
            />
        </>
    }} />)
}