import React, { useCallback, useState } from 'react';
import { useReactFlow } from 'reactflow';
import { SelectableValue } from '@grafana/data';
import { AsyncSelect } from '@grafana/ui';
import { GraphScene } from './GraphScene';
import { searchNodes } from './utils/graphIndex';


export const GraphSearch = ({ model }: { model: GraphScene }) => {
  const { getNode, setCenter, getZoom } = useReactFlow();
  const { selectedNodeId } = model.useState();
  const [inputValue, setInputValue] = useState('');
  const [prevSelected, setPrevSelected] = useState(selectedNodeId);

  // el texto se mantiene mientras el panel de detalles esté abierto y se borra al cerrarlo
  if (prevSelected !== selectedNodeId) {
    setPrevSelected(selectedNodeId);
    if (!selectedNodeId) { setInputValue(''); }
  }

  const loadOptions = useCallback(async (query: string): Promise<Array<SelectableValue<string>>> => {
    const index = model.getIndex();
    if (!index) { return []; }
    return searchNodes(index, query).map(e => ({ value: e.id, label: e.label, description: e.description }));
  }, [model]);

  const onSelect = useCallback(async (option: SelectableValue<string>) => {
    if (!option?.value) { return; }
    const id = option.value;
    await model.navigateToNode(id);   // revela el nodo si estaba oculto y lo selecciona
    setTimeout(() => {                // deja que React Flow mida el nodo recién añadido
      const node = getNode(id);
      if (!node) { return; }
      setCenter(
        node.position.x + (node.width ?? 180) / 2,
        node.position.y + (node.height ?? 60) / 2,
        { zoom: Math.max(getZoom(), 0.9), duration: 500 }
      );
    }, 50);
  }, [model, getNode, setCenter, getZoom]);

  return (
    <AsyncSelect
      width={32}
      value={null}                       // se comporta como buscador: tras elegir, se vacía
      inputValue={inputValue}
      onInputChange={(value, { action }) => { if (action === 'input-change') { setInputValue(value); } }}
      defaultOptions
      loadOptions={loadOptions}
      onChange={onSelect}
      placeholder="Search node..."
      noOptionsMessage="No nodes found"
      loadingMessage="Searching..."
    />
  );
};
