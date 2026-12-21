import type { GetMonitoringDestinationQuery } from "../../../graphql/monitoring/getMonitoringDestination.generated.js";
import { warnCredentialsRedacted, withoutNullish } from "../../../utils/monitoring/document.js";
import { parseApiHeaders } from "./schemas.js";

type Destination = NonNullable<GetMonitoringDestinationQuery["monitoringDestination"]>;

/** The same shape update -f accepts, so a get can be edited and written back. */
export const toDocument = (destination: Destination) => {
  const { config } = destination;
  if (config?.redacted) warnCredentialsRedacted();
  return withoutNullish({
    id: destination.id,
    name: destination.name,
    type: destination.type,
    config: config
      ? {
          webhook: withoutNullish({
            url: config.url,
            headers: parseApiHeaders(config.headers),
            secret: config.secret,
          }),
        }
      : undefined,
    members: destination.members.length > 0 ? destination.members : undefined,
    groups: destination.groups.length > 0 ? destination.groups : undefined,
  });
};
