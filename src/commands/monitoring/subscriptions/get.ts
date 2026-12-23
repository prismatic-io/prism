import { Cli, z } from "incur";
import { GetMonitoringSubscriptionDocument as GET_MONITORING_SUBSCRIPTION } from "../../../graphql/monitoring/getMonitoringSubscription.generated.js";
import { gqlRequest, requireResource } from "../../../graphql.js";
import { requestFailure } from "../../../utils/failure.js";
import { documentOptions, printDocument } from "../../../utils/monitoring/document.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { nonBlank } from "../../../utils/validation.js";
import { toDocument } from "./document.js";
import { subscriptionDocumentOutput } from "./schemas.js";

export default Cli.command({
  outputPolicy: "agent-only",
  description: "Show a Monitoring Subscription's full configuration",
  output: subscriptionDocumentOutput,
  args: z.object({ subscription: nonBlank.describe("ID of the subscription") }),
  options: z.object({ ...documentOptions() }),
  alias: { output: "o" },
  examples: [
    {
      description: "Save a subscription's configuration, edit it, and apply it with update",
      args: { subscription: "<subscription-id>" },
      options: { output: "yaml" },
    },
  ],
  async run(context) {
    const {
      args: { subscription },
      options,
    } = context;

    try {
      const { monitoringSubscription } = await withFeatureFlagError(() =>
        gqlRequest({ document: GET_MONITORING_SUBSCRIPTION, variables: { id: subscription } }),
      );
      const document = toDocument(requireResource(monitoringSubscription, "Subscription"));
      printDocument(document, options);
      return context.ok(subscriptionDocumentOutput.parse(document), {
        cta: {
          commands: [
            {
              command: "monitoring subscriptions update",
              description: "Apply an edited configuration",
              args: { subscription },
              options: { file: "<file>" },
            },
          ],
        },
      });
    } catch (error) {
      return context.error(requestFailure(error, "SUBSCRIPTION_GET_FAILED", true));
    }
  },
});
