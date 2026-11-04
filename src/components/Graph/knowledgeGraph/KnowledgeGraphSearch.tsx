import React, { useCallback, useState } from 'react';
import { useReactFlow } from 'reactflow';
import { Combobox, ComboboxOption } from '@grafana/ui';
import { KnowledgeGraphScene } from './KnowledgeGraphScene';
import { searchNodes } from './graphIndex';


export const KnowledgeGraphSearch = ({ model }: { model: KnowledgeGraphScene }) => {
  const { getNode, setCenter, getZoom } = useReactFlow();
  const { selectedNodeId } = model.useState();
  const [searchedOption, setSearchedOption] = useState<ComboboxOption<string> | null>(null);
  const [prevSelected, setPrevSelected] = useState(selectedNodeId);
  const [resetKey, setResetKey] = useState(0);

  // el nodo buscado se mantiene mientras el panel de detalles esté abierto y se borra al cerrarlo.
  // Combobox guarda su propio texto y no lo limpia al recibir value=null, así que se remonta con otra key
  if (prevSelected !== selectedNodeId) {
    setPrevSelected(selectedNodeId);
    if (!selectedNodeId) {
      setSearchedOption(null);
      setResetKey(k => k + 1);
    }
  }

  const loadOptions = useCallback(async (query: string): Promise<Array<ComboboxOption<string>>> => {
    const index = model.getIndex();
    if (!index) { return []; }
    return searchNodes(index, query).map(e => ({ value: e.id, label: e.label, description: e.description }));
  }, [model]);

  const onSelect = useCallback(async (option: ComboboxOption<string>) => {
    if (!option?.value) { return; }
    setSearchedOption(option);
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
    <Combobox
      key={resetKey}
      width={32}
      prefixIcon="search"
      value={searchedOption}
      options={loadOptions}
      onChange={onSelect}
      placeholder="Search node..."
    />
  );
};
