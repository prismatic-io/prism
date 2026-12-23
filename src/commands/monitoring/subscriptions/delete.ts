import { Cli, z } from "incur";
import { DeleteMonitoringSubscriptionDocument as DELETE_MONITORING_SUBSCRIPTION } from "../../../graphql/monitoring/deleteMonitoringSubscription.generated.js";
import { gqlRequest } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { confirm } from "../../../utils/prompts.js";
import { nonBlank } from "../../../utils/validation.js";

export default Cli.command({
  output: z.object({ deleted: z.array(z.string()) }).extend(warningsOutput),
  description: "Delete one or more Monitoring Subscriptions",
  args: z.object({
    subscriptions: z.array(nonBlank).min(1).describe("IDs of the subscriptions to delete"),
  }),
  async run(context) {
    const ids = [...new Set(context.args.subscriptions)];

    try {
      const noun = ids.length === 1 ? "subscription" : "subscriptions";
      if (!(await confirm(`Delete ${ids.length} ${noun}?`)))
        return context.error({
          code: "CANCELLED",
          message: "Nothing was deleted.",
          exitCode: 1,
          retryable: false,
        });

      const deleted: string[] = [];
      for (const id of ids) {
        try {
          const result = await withFeatureFlagError(() =>
            gqlRequest({ document: DELETE_MONITORING_SUBSCRIPTION, variables: { id } }),
          );
          if (!result.deleteMonitoringSubscription?.monitoringSubscription)
            throw new Error("The API did not confirm deletion.");
          deleted.push(id);
        } catch (error) {
          if (deleted.length === 0) throw error;
          const reason = error instanceof Error ? error.message : String(error);
          return context.error({
            code: "SUBSCRIPTION_DELETE_FAILED",
            message: `Deleted ${deleted.join(", ")}, then failed on ${id}: ${reason}`,
            exitCode: 1,
            retryable: false,
          });
        }
      }
      return context.ok({ deleted });
    } catch (error) {
      return context.error(requestFailure(error, "SUBSCRIPTION_DELETE_FAILED"));
    }
  },
});
