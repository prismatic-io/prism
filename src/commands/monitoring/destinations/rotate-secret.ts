import { Cli, z } from "incur";
import { GenerateMonitoringSigningSecretDocument as GENERATE_MONITORING_SIGNING_SECRET } from "../../../graphql/monitoring/generateMonitoringSigningSecret.generated.js";
import { UpdateMonitoringDestinationDocument as UPDATE_MONITORING_DESTINATION } from "../../../graphql/monitoring/updateMonitoringDestination.generated.js";
import { gqlRequest, requireOperationResult } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { nonBlank } from "../../../utils/validation.js";

export default Cli.command({
  output: z.object({ destinationId: z.string(), secret: z.string() }).extend(warningsOutput),
  description: "Generate a new signing secret for a webhook Monitoring Destination",
  args: z.object({ destination: nonBlank.describe("ID of the destination") }),
  async run(context) {
    const {
      args: { destination },
    } = context;

    try {
      const generated = await withFeatureFlagError(() =>
        gqlRequest({ document: GENERATE_MONITORING_SIGNING_SECRET }),
      );
      const secret = requireOperationResult(
        generated.generateMonitoringSigningSecret?.secret,
        "The API did not generate a signing secret",
      );
      const result = await withFeatureFlagError(() =>
        gqlRequest({
          document: UPDATE_MONITORING_DESTINATION,
          variables: { id: destination, config: { webhook: { secret } } },
        }),
      );
      requireOperationResult(
        result.updateMonitoringDestination?.monitoringDestination?.id,
        "Destination was not updated",
      );
      return context.ok({ destinationId: destination, secret });
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_ROTATE_SECRET_FAILED"));
    }
  },
});
