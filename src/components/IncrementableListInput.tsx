import React from "react"
import { useStyles2 } from "@grafana/ui"
import { GrafanaTheme2 } from "@grafana/data"
import { css } from "@emotion/css"

/** Editable list of inputs with a remove button per row and an add button below. */
export function IncrementableListInputComponent<T> ({value, setFunction, inputComponent, defaultNewElement, notEmpty = false}: {value: T[]} & {setFunction: (param: T[]) => void} & {inputComponent: (val: T, func: (e: React.FormEvent<HTMLInputElement>) => void) => React.JSX.Element} & {defaultNewElement: T} & {notEmpty?: boolean}): React.JSX.Element {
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
        if(notEmpty && value.length===1) { return };
        const aux = [...value];
        aux.splice(index, 1);
        setFunction(aux);
    }

    const addFunction = () => {
        const aux = [...value];
        // Object elements are copied so that each new row is independent (rows are matched by reference when edited)
        const newEl: T = typeof defaultNewElement === 'object' && defaultNewElement !== null ? structuredClone(defaultNewElement) : defaultNewElement;
        aux.push(newEl)
        setFunction(aux)
    }
    
    return (<div className={styles.wrapper}>
        {value.map((val: T, index: number) => (<div key={index} className={styles.row}>
                {inputComponent(val, (e: React.FormEvent<HTMLInputElement>) => {let aux = [...value]; aux[index] = e.currentTarget.value as unknown as T; setFunction(aux)})}
                <button className={styles.minusButton} onClick={(e) => {e.preventDefault(); removeFunction(index);}} disabled={notEmpty && value.length === 1}/>
        </div>))}
        <button className={styles.plusRow} onClick={(e) => {e.preventDefault(); addFunction();}} />
    </div>);
}
