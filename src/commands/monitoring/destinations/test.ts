import { Cli, z } from "incur";
import { TestMonitoringDestinationDocument as TEST_MONITORING_DESTINATION } from "../../../graphql/monitoring/testMonitoringDestination.generated.js";
import { gqlRequest, requireOperationResult } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { nonBlank } from "../../../utils/validation.js";

export default Cli.command({
  output: z
    .object({
      destinationId: z.string(),
      destinationEventId: z.string().optional(),
    })
    .extend(warningsOutput)
    .extend({ queued: z.literal(true) }),
  description: "Queue a test event for a webhook Monitoring Destination",
  args: z.object({ destination: nonBlank.describe("ID of the destination") }),
  async run(context) {
    const {
      args: { destination },
    } = context;

    try {
      const response = await withFeatureFlagError(() =>
        gqlRequest({ document: TEST_MONITORING_DESTINATION, variables: { id: destination } }),
      );
      const result = requireOperationResult(
        response.testMonitoringDestination?.result,
        "The API did not queue a test event",
      );
      if (!result.queued)
        return context.error({
          code: "DESTINATION_TEST_FAILED",
          message: "The delivery queue did not accept the test event.",
          exitCode: 1,
          retryable: true,
        });
      return context.ok(
        {
          destinationId: destination,
          queued: true,
          ...(result.destinationEventId ? { destinationEventId: result.destinationEventId } : {}),
        },
        {
          cta: {
            commands: [
              {
                command: "monitoring destinations deliveries",
                description: "Check delivery outcomes for this destination",
                args: { destination },
              },
            ],
          },
        },
      );
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_TEST_FAILED"));
    }
  },
});
