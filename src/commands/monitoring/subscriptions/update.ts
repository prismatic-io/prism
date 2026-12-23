import { Cli, z } from "incur";
import { ValidationError } from "../../../errors.js";
import { UpdateMonitoringSubscriptionDocument as UPDATE_MONITORING_SUBSCRIPTION } from "../../../graphql/monitoring/updateMonitoringSubscription.generated.js";
import { gqlRequest, requireOperationResult } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { warn } from "../../../utils/monitoring/document.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { loadInputFile } from "../../../utils/monitoring/inputFile.js";
import { confirm } from "../../../utils/prompts.js";
import { nonBlank } from "../../../utils/validation.js";
import {
  flagOverrides,
  scopeInput,
  subscriptionAlias,
  subscriptionDocumentSchema,
  subscriptionFlags,
  subscriptionUpdateSchema,
} from "./schemas.js";

const REPLACED_FIELDS = ["description", "scopes", "eventTypes", "destinationIds"] as const;

const replaceWarning = (subscription: string, file: string, cleared: readonly string[]) =>
  `Replace the whole configuration of ${subscription} with ${file === "-" ? "stdin" : file}?${
    cleared.length > 0
      ? ` ${cleared.join(", ")} ${cleared.length === 1 ? "is" : "are"} not in the file and will be cleared.${
          cleared.includes("scopes")
            ? " With no scopes, events for the whole organization are delivered."
            : ""
        }`
      : ""
  }`;

export default Cli.command({
  output: z.object({ subscriptionId: z.string() }).extend(warningsOutput),
  description:
    "Update a Monitoring Subscription: change fields with flags, or replace the whole configuration with -f",
  args: z.object({ subscription: nonBlank.describe("ID of the subscription") }),
  options: z.object(subscriptionFlags()),
  alias: subscriptionAlias,
  examples: [
    {
      description: "Pause a subscription",
      args: { subscription: "<subscription-id>" },
      options: { inactive: true },
    },
    {
      description: "Apply a file produced by `monitoring subscriptions get --output yaml`",
      args: { subscription: "<subscription-id>" },
      options: { file: "subscription.yml" },
    },
  ],
  async run(context) {
    const {
      args: { subscription },
      options: { file, ...flags },
    } = context;

    try {
      const replacing = file !== undefined;
      const {
        id,
        destinations: _destinations,
        warnings: _warnings,
        ...fields
      } = await loadInputFile({
        file,
        schema: replacing ? subscriptionDocumentSchema : subscriptionUpdateSchema,
        overrides: flagOverrides(flags),
      });
      if (id !== undefined && id !== subscription)
        throw new ValidationError({
          message: `The file describes subscription ${id}, not ${subscription}`,
        });
      if (!replacing && Object.values(fields).every((value) => value === undefined))
        throw new ValidationError({ message: "Provide at least one field to update" });

      let input = fields;
      if (replacing) {
        const cleared = REPLACED_FIELDS.filter((field) => fields[field] === undefined);
        if (!(await confirm(replaceWarning(subscription, file, cleared))))
          return context.error({
            code: "CANCELLED",
            message: "Nothing was changed.",
            exitCode: 1,
            retryable: false,
          });
        input = {
          ...fields,
          // The API reads null as "not provided"; an empty string is what clears a description.
          description: fields.description ?? "",
          scopes: fields.scopes ?? [],
          eventTypes: fields.eventTypes ?? [],
          destinationIds: fields.destinationIds ?? [],
        };
      }

      const result = await withFeatureFlagError(() =>
        gqlRequest({
          document: UPDATE_MONITORING_SUBSCRIPTION,
          variables: { input: { ...input, id: subscription, scopes: scopeInput(input.scopes) } },
        }),
      );
      const updated = requireOperationResult(
        result.updateMonitoringSubscription?.monitoringSubscription,
        "Subscription was not updated",
      );
      for (const { message } of updated.warnings) warn(message);
      return context.ok({ subscriptionId: updated.id });
    } catch (error) {
      return context.error(requestFailure(error, "SUBSCRIPTION_UPDATE_FAILED"));
    }
  },
});
