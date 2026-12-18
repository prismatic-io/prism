import { Cli, z } from "incur";
import { writeCommandStatus } from "../../../command.js";
import { GetMonitoringDestinationDocument as GET_MONITORING_DESTINATION } from "../../../graphql/monitoring/getMonitoringDestination.generated.js";
import { GetMonitoringDestinationDeliveriesDocument as GET_MONITORING_DESTINATION_DELIVERIES } from "../../../graphql/monitoring/getMonitoringDestinationDeliveries.generated.js";
import { gqlRequest, requireResource } from "../../../graphql.js";
import { warningsOutput } from "../../../output.js";
import { requestFailure } from "../../../utils/failure.js";
import { documentOptions, printDocument, warn } from "../../../utils/monitoring/document.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { nextPageOptions } from "../../../utils/pagination.js";
import { nonBlank, pageInfoSchema } from "../../../utils/validation.js";
import { windowOptions } from "../../executions/flags.js";
import {
  deliveryConditions,
  deliveryEventFlags,
  deliveryEventRowSchema,
  fetchDeliveryEvents,
  printDeliveryEvents,
  resolveDeliveryWindow,
  summaryOutput,
  toSummary,
  windowOutput,
} from "../deliveries.js";

const output = z
  .object({
    id: z.string(),
    ...windowOutput,
    ...z.object(summaryOutput).partial().shape,
    items: z.array(deliveryEventRowSchema),
    pageInfo: pageInfoSchema,
  })
  .extend(warningsOutput);

export default Cli.command({
  outputPolicy: "agent-only",
  description:
    "Show a Monitoring Destination's delivery outcomes and individual deliveries over the last 14 days",
  output,
  args: z.object({ destination: nonBlank.describe("ID of the destination") }),
  options: z.object({
    ...windowOptions("14d"),
    ...deliveryEventFlags(),
    ...documentOptions(),
  }),
  alias: { output: "o" },
  examples: [
    {
      description: "Failed deliveries in the last six hours",
      args: { destination: "<destination-id>" },
      options: { since: "6h", status: "failed" },
    },
  ],
  async run(context) {
    const {
      args: { destination },
      options: { status, ...options },
    } = context;

    try {
      const window = resolveDeliveryWindow(options);
      const { monitoringDestination } = await withFeatureFlagError(() =>
        gqlRequest({ document: GET_MONITORING_DESTINATION, variables: { id: destination } }),
      );
      requireResource(monitoringDestination, "Destination");

      const { monitoringDestinationDeliveryMetrics } = await withFeatureFlagError(() =>
        gqlRequest({
          document: GET_MONITORING_DESTINATION_DELIVERIES,
          variables: { id: destination, ...window },
        }),
      );
      if (!monitoringDestinationDeliveryMetrics)
        warn("The API has no delivery summary for this destination, so only deliveries are shown.");

      const { events, pageInfo } = await fetchDeliveryEvents({
        window,
        conditions: deliveryConditions({ destinationId: destination, status }),
        flags: options,
      });
      const summaryDocument = {
        id: destination,
        ...window,
        ...(monitoringDestinationDeliveryMetrics
          ? toSummary(monitoringDestinationDeliveryMetrics.summary)
          : {}),
      };
      printDocument(summaryDocument, options);
      const table = printDeliveryEvents(events, options);
      if (pageInfo.hasNextPage && pageInfo.endCursor && !context.agent)
        writeCommandStatus(
          `More deliveries are available. Use --all, or --after ${pageInfo.endCursor} for the next page.`,
        );
      return context.ok(
        output.parse({ ...summaryDocument, ...table, pageInfo }),
        context.agent && pageInfo.hasNextPage && pageInfo.endCursor
          ? {
              cta: {
                commands: [
                  {
                    command: "monitoring destinations deliveries",
                    description: "Fetch the next page of deliveries",
                    args: { destination },
                    options: {
                      ...nextPageOptions(options, pageInfo.endCursor),
                      ...(options.since !== undefined ? { since: options.since } : {}),
                      ...(options.until !== undefined ? { until: options.until } : {}),
                      ...(status !== undefined ? { status } : {}),
                    },
                  },
                ],
              },
            }
          : undefined,
      );
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_DELIVERIES_FAILED", true));
    }
  },
});
