import React from 'react';
import { ROUTES } from 'app-constants';
import { prefixRoute } from 'utils/utils.routing';
import { createFormPage, FormInputMode } from 'components/forms';
import { SceneMode, ThingFormScene, ThingFormSceneState } from 'pages/things/form/ThingFormScene';
import { connectionService } from 'services/connectionService';
import { describeApiError } from 'services/baseClient';
import { WoTThing } from 'types/wot.types';
import { buildConnectionThing, connectionFormIssue, ConnectionFormFields, jsonIssue } from './connectionPayload';
import { ConnectionFormTab } from './ConnectionFormTab';

/** What the form tab keeps in the scene `jsonForm`; the JSON text lives in `jsonString`. */
export interface ConnectionFormDraft {
  inputMode: FormInputMode;
  fields: ConnectionFormFields;
}

/** Why the connection cannot be created yet, or null; shared by the disabled Create button and the submit. */
export function connectionSubmitIssue(state: ThingFormSceneState): string | null {
  const draft = state.jsonForm as Partial<ConnectionFormDraft>;
  if (!draft.fields) {
    return 'The form is still loading.';
  }
  return draft.inputMode === 'json' ? jsonIssue(state.jsonString) : connectionFormIssue(draft.fields);
}

/**
 * Creation form of connections: a guided form for MQTT, Kafka or any other Benthos input, or the whole
 * Thing Description written as JSON.
 */
export class ConnectionFormScene extends ThingFormScene {
  public static override Component = createFormPage<ThingFormScene>({
    entityName: 'Connection',
    subtitle: 'Bring data from an MQTT broker, a Kafka cluster or any other Benthos input into OpenTwins as a Resource Thing.',
    maxWidth: 1200,
    framed: false,
    showCancel: false,
    // The preview (or the JSON editor) explains what is missing while the button is disabled
    isSubmitDisabled: (state) => connectionSubmitIssue(state) !== null,
    renderForm: (model) => <ConnectionFormTab model={model} />,
  });

  public constructor(mode: SceneMode, thingId?: string) {
    super(mode, thingId);
  }

  protected override listRoute(): string {
    return prefixRoute(ROUTES.Connections);
  }

  protected override detailsRoute(thingId: string): string {
    return prefixRoute(`${ROUTES.Connections}/${encodeURIComponent(thingId)}`);
  }

  public override handleSaveClick = async () => {
    const issue = connectionSubmitIssue(this.state);
    if (issue) {
      this.setState({ error: issue });
      return;
    }
    if (this.state.isSubmitting) {
      return;
    }
    const draft = this.state.jsonForm as ConnectionFormDraft;
    const thing: WoTThing = draft.inputMode === 'json' ? JSON.parse(this.state.jsonString) : buildConnectionThing(draft.fields);

    this.setState({ isSubmitting: true, error: null });
    try {
      await connectionService.postConnection(thing);
      this.showSavedEntity(thing.id);
    } catch (error) {
      this.setState({ error: describeApiError(error, 'Could not create the connection.') });
    } finally {
      this.setState({ isSubmitting: false });
    }
  };
}
