import { Cli, z } from "incur";
import { DeleteMonitoringDestinationDocument as DELETE_MONITORING_DESTINATION } from "../../../graphql/monitoring/deleteMonitoringDestination.generated.js";
import { gqlRequest } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { confirm } from "../../../utils/prompts.js";
import { nonBlank } from "../../../utils/validation.js";

export default Cli.command({
  output: z
    .object({ destinationId: z.string() })
    .extend(warningsOutput)
    .extend({ deleted: z.literal(true) }),
  description: "Delete a Monitoring Destination",
  args: z.object({ destination: nonBlank.describe("ID of the destination to delete") }),
  async run(context) {
    const {
      args: { destination },
    } = context;

    try {
      if (
        !(await confirm("Delete this destination? Subscriptions that deliver to it stop sending."))
      )
        return context.error({
          code: "CANCELLED",
          message: "Nothing was deleted.",
          exitCode: 1,
          retryable: false,
        });
      const result = await withFeatureFlagError(() =>
        gqlRequest({ document: DELETE_MONITORING_DESTINATION, variables: { id: destination } }),
      );
      if (!result.deleteMonitoringDestination?.monitoringDestination)
        return context.error({
          code: "DESTINATION_DELETE_FAILED",
          message: "The API did not confirm deletion.",
          exitCode: 1,
          retryable: false,
          cta: {
            commands: [
              {
                command: "monitoring destinations list",
                description: "Inspect destinations before retrying deletion",
              },
            ],
          },
        });
      return context.ok({ destinationId: destination, deleted: true });
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_DELETE_FAILED"));
    }
  },
});
