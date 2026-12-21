import { Cli, z } from "incur";
import { GetMonitoringDestinationDocument as GET_MONITORING_DESTINATION } from "../../../graphql/monitoring/getMonitoringDestination.generated.js";
import { gqlRequest, requireResource } from "../../../graphql.js";
import { requestFailure } from "../../../utils/failure.js";
import { documentOptions, printDocument } from "../../../utils/monitoring/document.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { nonBlank } from "../../../utils/validation.js";
import { toDocument } from "./document.js";
import { destinationDocumentOutput } from "./schemas.js";

export default Cli.command({
  outputPolicy: "agent-only",
  description: "Show a Monitoring Destination's full configuration",
  output: destinationDocumentOutput,
  args: z.object({ destination: nonBlank.describe("ID of the destination") }),
  options: z.object({ ...documentOptions() }),
  alias: { output: "o" },
  examples: [
    {
      description: "Save a destination's configuration, edit it, and apply it with update",
      args: { destination: "<destination-id>" },
      options: { output: "yaml" },
    },
  ],
  async run(context) {
    const {
      args: { destination },
      options,
    } = context;

    try {
      const { monitoringDestination } = await withFeatureFlagError(() =>
        gqlRequest({ document: GET_MONITORING_DESTINATION, variables: { id: destination } }),
      );
      const document = toDocument(requireResource(monitoringDestination, "Destination"));
      printDocument(document, options);
      return context.ok(destinationDocumentOutput.parse(document), {
        cta: {
          commands: [
            {
              command: "monitoring destinations update",
              description: "Apply an edited configuration",
              args: { destination },
              options: { file: "<file>" },
            },
          ],
        },
      });
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_GET_FAILED", true));
    }
  },
});
