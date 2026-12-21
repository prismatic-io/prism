import { Cli, z } from "incur";
import { ValidationError } from "../../../errors.js";
import { UpdateMonitoringDestinationDocument as UPDATE_MONITORING_DESTINATION } from "../../../graphql/monitoring/updateMonitoringDestination.generated.js";
import { gqlRequest, requireOperationResult } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import {
  INPUT_FILE_ALIAS,
  inputFileOption,
  loadInputFile,
} from "../../../utils/monitoring/inputFile.js";
import { nonBlank } from "../../../utils/validation.js";
import { destinationUpdateSchema, flagOverrides, webhookInput } from "./schemas.js";

export default Cli.command({
  output: z.object({ destinationId: z.string() }).extend(warningsOutput),
  description: "Update a webhook Monitoring Destination",
  args: z.object({ destination: nonBlank.describe("ID of the destination") }),
  options: z.object({
    ...inputFileOption(),
    name: nonBlank.optional().describe("Name of the destination"),
    url: z.string().optional().describe("https URL that events are delivered to"),
    header: z
      .array(z.string())
      .optional()
      .describe("Header to send with each delivery, as Key=Value (repeatable)"),
    secret: z.string().optional().describe("Secret used to sign deliveries"),
  }),
  alias: { ...INPUT_FILE_ALIAS, name: "n" },
  examples: [
    {
      description: "Change a destination's URL",
      args: { destination: "<destination-id>" },
      options: { url: "https://example.com/new-hook" },
    },
    {
      description: "Apply a file produced by `monitoring destinations get --output yaml`",
      args: { destination: "<destination-id>" },
      options: { file: "destination.yml" },
    },
  ],
  async run(context) {
    const {
      args: { destination },
      options: { file, ...flags },
    } = context;

    try {
      const input = await loadInputFile({
        file,
        schema: destinationUpdateSchema,
        overrides: flagOverrides(flags),
        warnOnNull: true,
      });
      if (input.id !== undefined && input.id !== destination)
        throw new ValidationError({
          message: `The file describes destination ${input.id}, not ${destination}`,
        });
      if (input.name === undefined && input.config === undefined)
        throw new ValidationError({ message: "Provide at least one field to update" });

      const result = await withFeatureFlagError(() =>
        gqlRequest({
          document: UPDATE_MONITORING_DESTINATION,
          variables: {
            id: destination,
            name: input.name,
            config: input.config && { webhook: webhookInput(input.config.webhook) },
          },
        }),
      );
      const destinationId = requireOperationResult(
        result.updateMonitoringDestination?.monitoringDestination?.id,
        "Destination was not updated",
      );
      return context.ok({ destinationId });
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_UPDATE_FAILED"));
    }
  },
});
