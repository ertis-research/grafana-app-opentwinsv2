import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react"
import QueryBuilder, { ActionProps, CombinatorSelectorProps, Field, FieldSelectorProps, formatQuery, NotToggleProps, OperatorSelectorProps, RuleGroupType, ShiftActionsProps, ValueEditorProps, ValueSelectorProps } from "react-querybuilder";
import { Combobox, useStyles2, Button, ComboboxOption, MultiCombobox, Input, IconButton, FieldSet, InlineField} from "@grafana/ui";
import { getSPARQLStyles } from "./SPARQL.styles";
import { IncrementableListInputComponent } from "pages/connections/form/tabs/ConnectionBaseTab";

// ------------------------------ Form Components ------------------------------

interface QueryBuilderContext {
    onAddNewField: (fieldName: string) => void;
}

export const GrafanaOperatorSelector: React.FC<OperatorSelectorProps> = ({
    options,
    value,
    handleOnChange,
}) => {
    const selectOptions: Array<ComboboxOption<string>> = Array.isArray(options)
        ? options.map((opt) => ({
            label: opt.label,
            value: opt.label,
        }))
        : [];

    const currentSelection = selectOptions.find((opt) => opt.value === value);

    return (
        <Combobox
            options={selectOptions}
            value={currentSelection}
            onChange={(selectableValue) => {
                if (selectableValue && selectableValue.value) {
                handleOnChange(selectableValue.value);
                }
            }}
        />
    );
};


export const GrafanaFieldSelector: React.FC<FieldSelectorProps> = ({
    options,
    value,
    handleOnChange,
    context
    }) => {
    // Convert react-querybuilder options to Grafana SelectableValue format
    const selectOptions: Array<ComboboxOption<string>> = Array.isArray(options) 
        ? options.map((opt) => ({
            label: opt.label,
            value: opt.label,
        }))
        : [];

    const currentSelection = selectOptions.find((opt) => opt.value === value);

    return (
        <Combobox
        createCustomValue={true}
        options={selectOptions}
        value={currentSelection}
        placeholder="Select or add a field name"
        onChange={(selectableValue) => {
            const newValue = selectableValue.value as string;

            const isExistingOption = selectOptions.some(opt => opt.value === newValue);
            
            if (!isExistingOption && context?.onAddNewField) {
                (context as QueryBuilderContext).onAddNewField(newValue);
            }

            handleOnChange(newValue);
        }}
        />
    );
};

export const GrafanaSimpleSelect: React.FC<ValueSelectorProps> = ({
    options,
    value,
    handleOnChange,
    disabled,
}, placeholder?: string) => {
    const mappedOptions: Array<ComboboxOption<string>> = Array.isArray(options) 
        ? options.map((opt) => ({
            label: opt.label,
            value: opt.label,
        }))
        : [];

    return (<>
        <Combobox
            options = {mappedOptions}
            value={value}
            placeholder={placeholder ?? ""}
            onChange={(v: any) => {
                // Combobox can return a string OR an object depending on how it's used
                const newValue = typeof v === 'string' ? v : v?.value;
                if (newValue !== undefined) {
                    handleOnChange(newValue);
                }
            }}
            disabled={disabled}
        />
    </>
        
    );
};

export const GrafanaCombinatorSelect = (props: CombinatorSelectorProps) => GrafanaSimpleSelect(props)

export const GrafanaValueSelect = (props: ValueSelectorProps) => GrafanaSimpleSelect(props, )

export const GrafanaValueEditor: React.FC<ValueEditorProps> = (props) => {
    const { 
        operator, 
        value, 
        handleOnChange, 
        valueSource, 
        type, 
        values,
        context
    } = props;

    // ---------------------------------------------------------
    // CASE 1: valueSource is 'field'
    // The user is comparing a field to another field.
    // ---------------------------------------------------------
    if (valueSource === 'field') {
        // RQB automatically populates 'values' with your fields array
        const fieldOptions: Array<ComboboxOption<string>> = Array.isArray(values)
        ? values.map((opt) => ({ label: opt.label, value: opt.name }))
        : [];
        
        const currentSelection = fieldOptions.find((opt) => opt.value === value);

        return (<Combobox
            options={fieldOptions}
            value={currentSelection}
            placeholder="Select a field"
            onChange={(sel) => {
                const newValue = sel?.value as string;
                if(newValue){
                    const isExistingOption = fieldOptions.some(opt => opt.value === newValue);
                    if(!isExistingOption && context && (context as QueryBuilderContext).onAddNewField){
                        (context as QueryBuilderContext).onAddNewField!(newValue);
                    }
                    handleOnChange(sel?.value)
                }
            }}
        />)
    }

    // ---------------------------------------------------------
    // CASE 2: List-related operators (e.g., 'in', 'notIn')
    // We should render a MultiSelect for multiple values.
    // ---------------------------------------------------------
    if (operator === 'in' || operator === 'not in' || type === 'multiselect') {
        const multiOptions: Array<ComboboxOption<string>> = Array.isArray(values)
        ? values.map((opt) => ({ label: opt.label, value: opt.name }))
        : [];
        
        // React-querybuilder usually stores 'in' values as a comma-separated string
        const valArray = Array.isArray(value) 
        ? value 
        : (typeof value === 'string' && value.trim() !== '' ? value.split(',').map(v => v.trim()) : []);

        return (
        <MultiCombobox
            options={multiOptions}
            createCustomValue={true}
            placeholder="Select or add the list items"
            value={valArray}
            onChange={(selectedItems) => {
                // Convert Grafana's selected items back to a comma-separated string
                const vals = selectedItems.map(item => item.value);
                handleOnChange(vals.join(','));
            }}
            enableAllOption={true}                
        />
        );
    }

    // Fallback: Standard Grafana Text Input
    return (
        <Input
        value={value}
        placeholder="Write the value to compare the field to"
        onChange={(e) => {handleOnChange(e.currentTarget.value);}}
        />
    );
};

export const GrafanaSimpleButton: React.FC<{title: string, label: string, disabled: boolean, clickFunc: ((e: React.MouseEvent) => void)}> = ({title, label, disabled, clickFunc}) => 
    <Button
        variant="secondary"
        size="sm"
        icon="plus"
        onClick={(e) => clickFunc(e as any)}
        disabled={disabled}
        title={title}
        style={{margin: '0px 10px'}}
    >
        {label}
  </Button>

export const GrafanaRemoveButton: React.FC<ActionProps> = ({
  handleOnClick,
  disabled,
  title,
}) => (
    <IconButton
        name="trash-alt"
        variant="destructive"
        size="md"
        onClick={(e) => handleOnClick(e as any)}
        disabled={disabled}
        tooltip={title || "Remove"}
    />
)

export const GrafanaAddActionButton: React.FC<ActionProps> = ({
  label,
  handleOnClick,
  disabled,
  title,
}) => GrafanaSimpleButton({
        title: (title as string),
        label: (label as string).split('+').slice(1).join('+') as string,
        disabled: (disabled as boolean),
        clickFunc: handleOnClick
    }
)

export const GrafanaShiftActions: React.FC<ShiftActionsProps> = (props) => {
    const {
        shiftUp,
        shiftDown,
        shiftDownDisabled,
        shiftUpDisabled
    } = props
    return (
    <div 
      style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        justifyContent: 'center',
        gap: '2px',
        marginRight: '8px',
        left: 0
      }}
    >
      <IconButton
        name="arrow-up"
        size="md"
        tooltip="Move up"
        onClick={shiftUp}
        disabled={shiftUpDisabled}
      />
      <IconButton
        name="arrow-down"
        size="md"
        tooltip="Move down"
        onClick={shiftDown}
        disabled={shiftDownDisabled}
      />
    </div>
  );
}

export const GrafanaCheckbox: React.FC<NotToggleProps> = (props) => {
    const {
        checked,
        handleOnChange,
    } = props;

    return (<Button
        variant='destructive'
        fill={checked ? "solid" : "outline"}
        size="sm"
        onClick={() => handleOnChange(!checked)}
    >NOT</Button>)
}

export interface SPARQLBuilderRef{
    triggerClear: () => void
}

export const SPARQLQueryBuilder = forwardRef<SPARQLBuilderRef, {updateQuery: ((e: string) => void)}>((props,ref) => {
    const [fields, setFields] = useState<Field[]>([]);
    const [formQuery, setFormQuery] = useState<RuleGroupType>({
        combinator: 'and',
        rules: []
    });
    const [availableVars, _] = useState<ComboboxOption[]>([]);
    const [selectedVars, setSelectedVars] = useState<string[]>([]);   
    const [whereClauses, setWhereClauses] = useState<Array<{subject?: string, predicate?: string, obj?: string}>>([{}]) 
    const {updateQuery} = props;

    useImperativeHandle(ref, () => ({
        triggerClear: () => {
            setFields([]);
            setFormQuery({
                combinator: 'and',
                rules: []
            });
            setSelectedVars([]);
        }
    }));
    
    const styles = useStyles2(getSPARQLStyles);

    const FieldBuilder = (name: string, label?: string): Field => {
        return {
            name: name,
            label: label ?? name,
        };
    };
    
    const handleAddNewField = useCallback((newFieldName: string) => {
        setFields((prevFields) => {
        if (prevFields.some(f => f.name === newFieldName)){ return prevFields; }
        return [...prevFields, FieldBuilder(newFieldName)];
        });
    }, []);

    const updateWhereSubject = (val: {subject?: string, predicate?: string, obj?: string}, newSubject: string) => {
        setWhereClauses((prevWheres) => 
            prevWheres.map((item) => 
                item === val 
                    ? { ...item, subject: newSubject } 
                    : item
            )
        );
    }

    const updateWherePredicate = (val: {subject?: string, predicate?: string, obj?: string}, newPredicate: string) => {
        setWhereClauses((prevWheres) => 
            prevWheres.map((item) => 
                item === val 
                    ? { ...item, predicate: newPredicate } 
                    : item
            )
        );
    }

    const updateWhereObject = (val: {subject?: string, predicate?: string, obj?: string}, newObject: string) => {
        setWhereClauses((prevWheres) => 
            prevWheres.map((item) => 
                item === val 
                    ? { ...item, obj: newObject } 
                    : item
            )
        );
    }

    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!containerRef.current) { return };

        const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
            
            const newlyAddedElement = mutation.addedNodes[0] as HTMLElement;
            
            if (newlyAddedElement.scrollIntoView) {
                newlyAddedElement.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center'
                });
            }
            }
        }
        });

        observer.observe(containerRef.current, { 
        childList: true,
        subtree: true
        });

        // Clean up when the component unmounts
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        updateQuery(
            `SELECT ${selectedVars.length === 0 ? '*' : selectedVars.map(variable=> `?${variable}`).join(' ')} WHERE { ${whereClauses.length === 0 ? '?s ?p ?o' : whereClauses.map(where => `${where.subject ?? '?s'} ${where.predicate ?? '?p'} ${where.obj ?? '?o'}`).join(' ; ')} . ${formQuery.rules.length === 0 ? '' : `FILTER(${formatQuery(formQuery, 'sparql')})`}}`)
    }, [formQuery, selectedVars, whereClauses, updateQuery])

    return (
        <div ref={containerRef} className={styles.builder}>
            <div className={`${styles.queryField}`}>
                <InlineField label="SELECT Variables" className={styles.selectFieldSet}>
                    <div>
                        <MultiCombobox
                            options={availableVars}
                            value={selectedVars}
                            onChange={(items) => setSelectedVars(items.map(item => item.value as string))}
                            createCustomValue={true}
                            placeholder="Select variables to return..."
                        />
                    </div>
                </InlineField>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, gap: '10px' }}>
                <div 
                    className={`${styles.queryField} ${styles.mainField}`} 
                    style={{ 
                        flex: '0 1 auto', 
                        maxHeight: '50%', 
                        minHeight: '60px', 
                        overflowY: 'auto' 
                    }}
                >
                    <FieldSet label={"WHERE statements"}>
                        <IncrementableListInputComponent
                            value={whereClauses}
                            setFunction={setWhereClauses}
                            inputComponent={(val, func) => <div className={styles.whereClauseWrapper}>
                                <Input value={val.subject} defaultValue={undefined} placeholder="?s" onChange={(e) => updateWhereSubject(val, e.currentTarget.value)}/>
                                <Input value={val.predicate} defaultValue={undefined} placeholder="?p" onChange={(e) => updateWherePredicate(val, e.currentTarget.value)}/>
                                <Input value={val.obj} defaultValue={undefined} placeholder="?o" onChange={(e) => updateWhereObject(val, e.currentTarget.value)}/>
                            </div>}
                            defaultNewElement={{}}
                            notEmpty={true}
                        />
                    </FieldSet>
                </div>

                <div 
                    className={`${styles.queryField} ${styles.mainField}`} 
                    style={{ 
                        flex: '1 1 0px', 
                        minHeight: '80px', 
                        display: 'flex', 
                        flexDirection: 'column', 
                        overflow: 'hidden' 
                    }}
                >
                    <FieldSet label="FILTER statements" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, margin: 0 }}>
                        <div style={{ flex: '1 1 0px', minHeight: 0, overflowY: 'auto' }}>
                            <QueryBuilder
                                query={formQuery}
                                onQueryChange={setFormQuery}
                                getValueSources={() => ['value', 'field']}
                                controlElements={{
                                    fieldSelector: GrafanaFieldSelector,
                                    operatorSelector: GrafanaOperatorSelector,
                                    valueSourceSelector: GrafanaValueSelect,
                                    combinatorSelector: GrafanaCombinatorSelect,
                                    valueEditor: GrafanaValueEditor,
                                    addRuleAction: GrafanaAddActionButton,
                                    addGroupAction: GrafanaAddActionButton,
                                    removeGroupAction: GrafanaRemoveButton,
                                    removeRuleAction: GrafanaRemoveButton,
                                    notToggle: GrafanaCheckbox,
                                    shiftActions: GrafanaShiftActions,
                                }}
                                resetOnFieldChange={false}
                                showCombinatorsBetweenRules={true}
                                showNotToggle={true}
                                showShiftActions={true}
                                context={{
                                    onAddNewField: handleAddNewField
                                }}
                                controlClassnames={{
                                    queryBuilder: styles.queryBuilderWrapper,
                                    ruleGroup: styles.groupRow,
                                    rule: styles.ruleRow,
                                    header: styles.headerRow,
                                    body: styles.bodyGroup,
                                    betweenRules: styles.combinator
                                }}
                                fields={fields}
                            />
                        </div>
                    </FieldSet>
                </div>
            </div>
        </div>
    )
});

SPARQLQueryBuilder.displayName = 'SPARQLQueryBuilder';
