import type { GetMonitoringSubscriptionQuery } from "../../../graphql/monitoring/getMonitoringSubscription.generated.js";
import { warn, withoutNullish } from "../../../utils/monitoring/document.js";

type Subscription = NonNullable<GetMonitoringSubscriptionQuery["monitoringSubscription"]>;

/** The same shape update -f accepts, so a get can be edited and written back. */
export const toDocument = (subscription: Subscription) => {
  for (const { message } of subscription.warnings) warn(message);
  return withoutNullish({
    id: subscription.id,
    name: subscription.name,
    description: subscription.description,
    active: subscription.active,
    scopes: subscription.scopes.map((scope) => withoutNullish(scope)),
    eventTypes: subscription.eventTypes.map((eventType) => withoutNullish(eventType)),
    destinationIds: subscription.destinations.map(({ id }) => id),
    destinations: subscription.destinations,
    warnings: subscription.warnings.length > 0 ? subscription.warnings : undefined,
  });
};
