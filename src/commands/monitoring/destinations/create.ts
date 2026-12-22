import { Cli, z } from "incur";
import { CreateMonitoringDestinationDocument as CREATE_MONITORING_DESTINATION } from "../../../graphql/monitoring/createMonitoringDestination.generated.js";
import { GenerateMonitoringSigningSecretDocument as GENERATE_MONITORING_SIGNING_SECRET } from "../../../graphql/monitoring/generateMonitoringSigningSecret.generated.js";
import { gqlRequest, requireOperationResult } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { warn } from "../../../utils/monitoring/document.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import {
  INPUT_FILE_ALIAS,
  inputFileOption,
  loadInputFile,
} from "../../../utils/monitoring/inputFile.js";
import { nonBlank } from "../../../utils/validation.js";
import { destinationDocumentSchema, flagOverrides, webhookInput } from "./schemas.js";

export default Cli.command({
  output: z
    .object({
      destinationId: z.string(),
      secret: z.string().optional().describe("Signing secret, present when the CLI generated it"),
    })
    .extend(warningsOutput),
  description: "Create a webhook Monitoring Destination",
  options: z.object({
    ...inputFileOption(),
    name: nonBlank.optional().describe("Name of the destination"),
    url: z.string().optional().describe("https URL that events are delivered to"),
    header: z
      .array(z.string())
      .optional()
      .describe("Header to send with each delivery, as Key=Value (repeatable)"),
    secret: z
      .string()
      .optional()
      .describe("Secret used to sign deliveries. A new one is generated and printed if omitted"),
  }),
  alias: { ...INPUT_FILE_ALIAS, name: "n" },
  examples: [
    {
      description: "Create a destination from flags",
      options: { name: "On-call", url: "https://example.com/hooks", header: ["X-Team=sre"] },
    },
    {
      description: "Create a destination from a file, taking the secret from the environment",
      options: { file: "destination.yml" },
    },
  ],
  async run(context) {
    const { file, ...flags } = context.options;

    try {
      const input = await loadInputFile({
        file,
        schema: destinationDocumentSchema,
        overrides: flagOverrides(flags),
      });
      const generated =
        input.config.webhook.secret === undefined
          ? await withFeatureFlagError(() =>
              gqlRequest({ document: GENERATE_MONITORING_SIGNING_SECRET }),
            )
          : undefined;
      const secret = generated
        ? requireOperationResult(
            generated.generateMonitoringSigningSecret?.secret,
            "The API did not generate a signing secret",
          )
        : undefined;
      const result = await withFeatureFlagError(() =>
        gqlRequest({
          document: CREATE_MONITORING_DESTINATION,
          variables: {
            name: input.name,
            config: {
              webhook: webhookInput({
                ...input.config.webhook,
                secret: secret ?? input.config.webhook.secret,
              }),
            },
          },
        }),
      );
      const destinationId = requireOperationResult(
        result.createMonitoringDestination?.monitoringDestination?.id,
        "Destination was not created",
      );
      if (secret) warn("Store the signing secret now. It may not be visible to other users.");
      return context.ok(
        { destinationId, secret },
        {
          cta: {
            commands: [
              {
                command: "monitoring destinations test",
                description: "Send a test event to the new destination",
                args: { destination: destinationId },
              },
            ],
          },
        },
      );
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_CREATE_FAILED"));
    }
  },
});
