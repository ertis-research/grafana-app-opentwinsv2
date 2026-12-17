import { ThingListSceneRenderer } from "pages/things/list/ThingsListRenderer";

export const ConnectionsListSceneRenderer = ThingListSceneRenderer("Connection", false, {
  showResourceThingsFilter: false,
  // No badge while the status is loading, so the cards do not flash a wrong one
  cardBadge: (thing, model) => {
    const status = model.state.connectionStatuses[thing.id];
    return status && status !== 'loading' ? status : null;
  },
})
