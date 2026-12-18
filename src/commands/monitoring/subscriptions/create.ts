import { Cli, z } from "incur";
import { CreateMonitoringSubscriptionDocument as CREATE_MONITORING_SUBSCRIPTION } from "../../../graphql/monitoring/createMonitoringSubscription.generated.js";
import { gqlRequest, requireOperationResult } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { warn } from "../../../utils/monitoring/document.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { loadInputFile } from "../../../utils/monitoring/inputFile.js";
import {
  flagOverrides,
  scopeInput,
  subscriptionAlias,
  subscriptionDocumentSchema,
  subscriptionFlags,
} from "./schemas.js";

export default Cli.command({
  output: z.object({ subscriptionId: z.string() }).extend(warningsOutput),
  description: "Create a Monitoring Subscription",
  options: z.object(subscriptionFlags()),
  alias: subscriptionAlias,
  examples: [
    {
      description: "Deliver instance deployments for one customer to a destination",
      options: {
        name: "Acme deployments",
        event: ["instance.deployed"],
        include: ["customer:<customer-id>"],
        destination: ["<destination-id>"],
      },
    },
    { description: "Create a subscription from a file", options: { file: "subscription.yml" } },
  ],
  async run(context) {
    const { file, ...flags } = context.options;

    try {
      const input = await loadInputFile({
        file,
        schema: subscriptionDocumentSchema,
        overrides: flagOverrides(flags),
      });
      const result = await withFeatureFlagError(() =>
        gqlRequest({
          document: CREATE_MONITORING_SUBSCRIPTION,
          variables: {
            input: {
              name: input.name,
              description: input.description,
              active: input.active,
              scopes: scopeInput(input.scopes),
              eventTypes: input.eventTypes,
              destinationIds: input.destinationIds,
            },
          },
        }),
      );
      const created = requireOperationResult(
        result.createMonitoringSubscription?.monitoringSubscription,
        "Subscription was not created",
      );
      for (const { message } of created.warnings) warn(message);
      return context.ok({ subscriptionId: created.id });
    } catch (error) {
      return context.error(requestFailure(error, "SUBSCRIPTION_CREATE_FAILED"));
    }
  },
});
