import React, { useEffect, useState } from "react"
import { ConnectionFormScene } from "../ConnectionFormScene"
import { SceneComponentProps } from "@grafana/scenes"
import { ConnectionBaseTab, IncrementableListInputComponent } from "./ConnectionBaseTab"
import { Field, Input, styleMixins, useStyles2 } from "@grafana/ui"
import { getConnectionFormStyles } from "../connectionFormstyles"

export const KafkaFormTab: React.FC<{model: any}> = ({model}: SceneComponentProps<ConnectionFormScene>) => {
    const styles = useStyles2(getConnectionFormStyles)
    
    // for kafka: topic and addresses.
    const [addresses, setAddresses] = useState([{address: "", port: 9092}])
    const [topics, setTopics] = useState(['']);
    const [consumerGroup, setConsumerGroup] = useState("");

    const formFields = {
        "addresses": addresses.map((item) => {
            return `${item.address}:${item.port}`
        }),
        "topics": topics,
        "consumer_group": consumerGroup
    };

    const updateAddress = (val: {address: string, port:number}, newAddress: string) => {
        setAddresses((prevAddress) => 
            prevAddress.map((item) => 
                item === val 
                    ? { ...item, address: newAddress } 
                    : item
            )
        );
    }

    const updatePort = (val: {address: string, port:number}, newPort: number) => {
        setAddresses((prevAddress) => 
            prevAddress.map((item) => 
                item === val 
                    ? { ...item, port: newPort } 
                    : item
            )
        );
    }

    return (<ConnectionBaseTab model={model} idPrefix={"urn:connections:kafka:"} formFields={formFields} additionalFields={{
        "Kafka specific fields": <> 
            <Field
                label="Addresses"
                description="The list of addresses of input Kafka brokers"
                children={
                    <IncrementableListInputComponent 
                        value={addresses} 
                        setFunction={setAddresses} 
                        inputComponent={(val, func) => (
                            <div className={styles.multiForm}>
                                <div className={`${styles.leftSubInput} ${styles.biggerSubInput}`}>
                                    <Input
                                        value={val.address}
                                        onChange={(e) => updateAddress(val, e.currentTarget.value)}
                                        pattern=".*\S.*"
                                        onInvalid={(e) => e.currentTarget.setCustomValidity("This field cannot be empty or just spaces.")}
                                        onInput={(e) => e.currentTarget.setCustomValidity("")}
                                        required
                                    />
                                </div>
                                <div className={`${styles.rightSubInput} ${styles.smallerSubInput}`}>
                                    <Input
                                        type="number"
                                        prefix=":"
                                        value={val.port}
                                        onChange={(e) => updatePort(val, Number(e.currentTarget.value))}
                                        pattern="[1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5]"
                                        onInvalid={(e) => e.currentTarget.setCustomValidity("This field must be a value between 1 and 65535")}
                                        onInput={(e) => e.currentTarget.setCustomValidity("")}
                                        required
                                    />
                                </div>
                            </div>
                            )} 
                        defaultNewElement={{address: "", port: 9092}}
                        notEmpty={true}/>
                }
            />
            <Field
                label="Topics"
                description="The list of Kafka topics to get the messages from"
                children={
                    <IncrementableListInputComponent 
                        value={topics} 
                        setFunction={setTopics}
                        inputComponent={(val, func) => (
                            <Input 
                                value={val} 
                                onChange={func} 
                                maxLength={249}
                                pattern=".*\S.*"
                                onInvalid={(e) => e.currentTarget.setCustomValidity("This field cannot be empty or just spaces.")}
                                onInput={(e) => e.currentTarget.setCustomValidity("")}
                                required/>)} 
                            defaultNewElement="" 
                            notEmpty={true}/>
                }
            />
            <Field
                label="Consumer group"
                description="The consumer group identifier"
                children={
                    <Input 
                        value={consumerGroup} 
                        onChange={(e) => setConsumerGroup(e.currentTarget.value)} 
                        maxLength={249}
                        pattern=".*\S.*"
                        onInvalid={(e) => e.currentTarget.setCustomValidity("This field cannot be empty or just spaces.")}
                        onInput={(e) => e.currentTarget.setCustomValidity("")}
                        required/>
                }
            />
        </>}
    }/>)
}