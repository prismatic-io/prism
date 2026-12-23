import type { ListMonitoringEventTypesQuery } from "../../../graphql/monitoring/listMonitoringEventTypes.generated.js";
import { ListMonitoringEventTypesDocument as LIST_MONITORING_EVENT_TYPES } from "../../../graphql/monitoring/listMonitoringEventTypes.generated.js";
import { gqlRequest } from "../../../graphql.js";

type EventTypeInfo = NonNullable<ListMonitoringEventTypesQuery["webhookEventTypes"][number]>;

/** Ids look like "instance.deployed"; subscriptions take the two halves separately. */
export const splitEventTypeId = (id: string) => {
  const separator = id.indexOf(".");
  return separator < 0
    ? { entity: id, eventType: "" }
    : { entity: id.slice(0, separator), eventType: id.slice(separator + 1) };
};

export const fetchEventTypes = async () => {
  const { webhookEventTypes } = await gqlRequest({ document: LIST_MONITORING_EVENT_TYPES });
  return webhookEventTypes
    .filter((info): info is EventTypeInfo => info !== null)
    .map(({ id, name }) => ({ id, name, ...splitEventTypeId(id) }));
};
