import React, { useRef, useState } from 'react';
import { Alert, Button, Combobox, ComboboxOption, Field, Input, Modal } from '@grafana/ui';
import { WoTLink } from 'types/wot.types';
import { searchThingOptions } from './thingSearch';

/** Content type of a link whose target is another Thing. */
export const THING_DESCRIPTION_TYPE = 'application/td+json';

/** A link can be saved once it has a relation and a target. */
export const isCompleteLink = (link: WoTLink) => Boolean(link.rel?.trim() && link.href.trim());

/** Link without surrounding spaces and without an empty content type. */
export const normalizeLink = (link: WoTLink): WoTLink => ({
  rel: link.rel?.trim(),
  href: link.href.trim(),
  ...(link.type?.trim() ? { type: link.type.trim() } : {}),
});

/** Fields of a link, shared by the link modal of the Relations tab and the Thing form. */
export const LinkFields = ({ value, onChange, autoFocus = false }: {
  value: WoTLink;
  onChange: (link: WoTLink) => void;
  autoFocus?: boolean;
}) => {
  // Ids offered by the search, to tell a registered Thing from a value typed by hand
  const registeredThingIds = useRef(new Set<string>());

  const searchTargets = async (query: string): Promise<Array<ComboboxOption<string>>> => {
    const options = await searchThingOptions(query);
    options.forEach((option) => registeredThingIds.current.add(option.value));
    return options;
  };

  const changeTarget = (option: ComboboxOption<string> | null) => {
    const target = option?.value ?? '';
    // A registered Thing is a Thing Description, so the content type can be filled in for the user
    const type = registeredThingIds.current.has(target) && !value.type?.trim() ? THING_DESCRIPTION_TYPE : value.type;
    onChange({ ...value, href: target, type });
  };

  return (
    <>
      <Field noMargin label="Relation (rel)" description="Name of the relationship, e.g. feeds or otv2:hasPart." required>
        <Input autoFocus={autoFocus} value={value.rel ?? ''} onChange={(e) => onChange({ ...value, rel: e.currentTarget.value })} placeholder="e.g. feeds" />
      </Field>
      <Field noMargin label="Target (href)" description="Search a registered Thing by title or id, or type any id or URI." required>
        <Combobox<string>
          options={searchTargets}
          createCustomValue
          customValueDescription="Use this id or URI"
          isClearable
          value={value.href || null}
          onChange={changeTarget}
          placeholder="e.g. urn:dev:ops:pump-1"
        />
      </Field>
      <Field noMargin label="Content type" description={`Optional. ${THING_DESCRIPTION_TYPE} when the target is another Thing.`}>
        <Input value={value.type ?? ''} onChange={(e) => onChange({ ...value, type: e.currentTarget.value })} placeholder={THING_DESCRIPTION_TYPE} />
      </Field>
    </>
  );
};

/** Form to create or edit a link, used by the Relations tab. */
export const LinkFormModal = ({ initial, isSaving, error, onSave, onDismiss }: {
  /** Link being edited; a new link is created when it is absent. */
  initial?: WoTLink;
  isSaving: boolean;
  error?: string;
  onSave: (link: WoTLink) => void;
  onDismiss: () => void;
}) => {
  const [link, setLink] = useState<WoTLink>(initial ?? { rel: '', href: '' });
  const isValid = isCompleteLink(link);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isValid) {
      onSave(normalizeLink(link));
    }
  };

  return (
    <Modal title={initial ? 'Edit link' : 'Add link'} isOpen onDismiss={onDismiss}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && <Alert severity="error" title="The link could not be saved">{error}</Alert>}
        <LinkFields value={link} onChange={setLink} autoFocus />
        <Modal.ButtonRow>
          <Button variant="secondary" fill="outline" onClick={onDismiss}>Cancel</Button>
          <Button type="submit" disabled={!isValid || isSaving} icon={isSaving ? 'spinner' : undefined}>Save</Button>
        </Modal.ButtonRow>
      </form>
    </Modal>
  );
};
