import { SceneComponentProps } from "@grafana/scenes"
import { ConnectionFormScene } from "../ConnectionFormScene"
import React, { useEffect, useState } from "react"
import { Field, Input, Switch, useStyles2 } from "@grafana/ui"
import { getConnectionFormStyles } from "../connectionFormstyles"
import { GrafanaTheme2 } from "@grafana/data"
import { css } from "@emotion/css"

export function IncrementableListInputComponent<T> ({value, setFunction, inputComponent, defaultNewElement, notEmpty = false} : {value: T[]} & {setFunction: (param: T[]) => void} & {inputComponent: (val: T, func: (e: React.FormEvent<HTMLInputElement>) => void) => React.JSX.Element} & {defaultNewElement: T} & {notEmpty?: boolean}): React.JSX.Element {
    const styles = useStyles2((theme: GrafanaTheme2) => {
        const textDisabled = theme.colors.text.disabled;
        const bgSecondary = theme.colors.background.secondary;
        const border = theme.colors.border.medium;

        return {
            wrapper: css`
                display: flex;
                flex-direction: column;
                gap: 10px;
            `,
            row: css`
                display: flex;
                column-count: 2;
                flex-direction: row;
                width: 100%;
                align-items: center;
                gap: 10px;;
            `,
            minusButton: css`
                position: relative; 
                height: 32px;
                width: 32px;
                background-color: ${bgSecondary};
                border: 1px solid ${border};
                border-radius: 2px;
                cursor: pointer;
                flex-shrink: 0;

                &::before {
                    content: '';
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%); 
                    background-color: ${textDisabled};  
                    border-radius: 1px; 
                }

                &::before {
                    width: 50%; 
                    height: 2px;  
                }

                &:disabled {
                    cursor: not-allowed;
                    opacity: 0.5; /* Makes it look faded out */
                    background-color: ${theme.colors.action.disabledBackground}; /* Optional: Grafana's disabled background */
                    color: ${theme.colors.text.disabled}; /* Optional: Grafana's disabled text */
                    border-color: transparent; /* Optional: remove the border when disabled */
                }
            `,
            plusRow: css`
                position: relative; 
                width: 100%;
                border: 1px solid ${border};
                border-radius: 2px;
                background-color: ${bgSecondary};
                cursor: pointer;
                height: 30px;

                &::before, &::after {
                    content: '';
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%); 
                    background-color: ${textDisabled};  
                    border-radius: 1px; 
                }

                &::before {
                    width: 15px; 
                    height: 2px;  
                }

                &::after {
                    height: 15px; 
                    width: 2px; 
                }
            `
        }
    })

    const removeFunction = (index: number) => {
        if(notEmpty && value.length===1)
            return;
        const aux = [...value];
        aux.splice(index, 1);
        setFunction(aux);
    }

    const addFunction = () => {
        const aux = [...value];
        const newEl: T = defaultNewElement;
        aux.push(newEl)
        setFunction(aux)
    }
    
    return (<div className={styles.wrapper}>
        {value.map((val: T, index: number) => (<div className={styles.row}>
                {inputComponent(val, (e: React.FormEvent<HTMLInputElement>) => {let aux = [...value]; aux[index] = e.currentTarget.value as unknown as T; setFunction(aux)})}
                <button className={styles.minusButton} onClick={(e) => {e.preventDefault(); removeFunction(index);}} disabled={notEmpty && value.length === 1}/>
        </div>))}
        <button className={styles.plusRow} onClick={(e) => {e.preventDefault(); addFunction();}} />
    </div>);
} 

export const ConnectionBaseTab: React.FC<{model: any, idPrefix: any, additionalFields: any, formFields: any}> = ({model, idPrefix, additionalFields = {}, formFields = {}} : SceneComponentProps<ConnectionFormScene> & {idPrefix: string} & {additionalFields: Record<string, React.JSX.Element>} & {formFields: Record<string, any>}) => {
    const styles = useStyles2(getConnectionFormStyles);
    const {jsonForm} = model.useState();

    const [identifier, setIdentifier] = useState("");
    const [title, setTitle] = useState("New Connection")
    const [isAuthEnabled, setAuthEnabled] = useState(false);
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    
    //TODO: General information (identifier*, status* (def: true), host URI*, authentication toggler*******, SSL toggler)
    //TODO: Sources ??
    //TODO: Targets ??
    //TODO: Protocol specific fields -> recieve a component/list of components and index them

    //TODO: Mapping to jsonString

    useEffect(() => {
        const newForm: Record<string, any> = {
                "id": `${idPrefix}${identifier}`,
                "title": title,
            }
        if(isAuthEnabled)
            model.restartFormState({...newForm, ...formFields, ...{"user": username, "password": password}})
        else
            model.restartFormState({...newForm, ...formFields})
    }, [model, title, identifier, username, password, formFields])

    useEffect(() => {
        if(isAuthEnabled){
            model.completeFormState({"user": username, "password": password})
        }else{
            const newForm = Object.fromEntries(Object.entries(jsonForm).filter(([key, _]) => (key!=="user") && (key!=="password")))
            model.restartFormState(newForm);
        }
    }, [isAuthEnabled])
    
     return (<div>
        <h4 className={styles.categoryHeader}>General Information</h4>
        <span>{JSON.stringify(jsonForm)}</span>
        {/* ID */}
        <Field
            label={"Identifier *"}
            description={"A unique identifier for the connection"} 
            children={(
            <Input
                prefix={<span>{idPrefix}</span>}
                value={identifier}
                onChange={(e) => setIdentifier(e.currentTarget.value)}
                pattern=".*\S.*"
                onInvalid={(e) => e.currentTarget.setCustomValidity("This field cannot be empty or just spaces.")}
                onInput={(e) => e.currentTarget.setCustomValidity("")}
                required
            />)}/>
        
        {/* TITLE */}
        <Field
            label="Title"
            description="The title of the connection"
            children={(
                <Input
                    value={title}
                    onChange={(e) => setTitle(e.currentTarget.value)}
                />
            )}
        />

        {/* AUTHENTICATION */}
        <Field
            label="Authentication"
            description="Enable username and password authentication"
            children={(<>
                <Switch value={isAuthEnabled} onChange={(e) => setAuthEnabled(e.currentTarget.checked)} />
                {isAuthEnabled && (<div className={styles.subMenuContainer}>
                    <Field
                        label="Username"
                        children={(<Input value={username} onChange={(e) => setUsername(e.currentTarget.value)}/>)}
                    />
                    <Field
                        label="Password"
                        children={(<Input type="password" value={password} onChange={(e) => setPassword(e.currentTarget.value)}/>)}
                    />
                </div>)}
            </>
            )}
        />

        {/* ADDITIONAL FIELDS */}
        
        {Object.entries(additionalFields).map(([categoryName, Component]) => <>
            <h4 className={styles.categoryHeader}>{categoryName}</h4>
            {Component} 
        </>)}

    </div>)
}
