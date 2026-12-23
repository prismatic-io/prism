import { Cli, z } from "incur";
import { writeCommandStatus } from "../../../command.js";
import type { GetMonitoringSubscriptionDeliveriesQuery } from "../../../graphql/monitoring/getMonitoringSubscriptionDeliveries.generated.js";
import { GetMonitoringSubscriptionDeliveriesDocument as GET_MONITORING_SUBSCRIPTION_DELIVERIES } from "../../../graphql/monitoring/getMonitoringSubscriptionDeliveries.generated.js";
import { gqlRequest, requireResource } from "../../../graphql.js";
import { requestFailure } from "../../../utils/failure.js";
import { documentOptions, printDocument } from "../../../utils/monitoring/document.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { requireRawId } from "../../../utils/monitoring/globalId.js";
import { collectPages, nextPageOptions } from "../../../utils/pagination.js";
import { nonBlank, pageInfoSchema } from "../../../utils/validation.js";
import { windowOptions } from "../../executions/flags.js";
import {
  deliveryConditions,
  deliveryEventFlags,
  deliveryEventRowSchema,
  fetchDeliveryEvents,
  printDeliveryEvents,
  referenceOutput,
  resolveDeliveryWindow,
  summaryOutput,
  toSummary,
  windowOutput,
} from "../deliveries.js";

type Metrics = NonNullable<
  GetMonitoringSubscriptionDeliveriesQuery["monitoringSubscriptionDeliveryMetrics"]
>;
type DestinationMetrics = Metrics["destinations"]["nodes"][number];

const output = z.object({
  id: z.string(),
  ...windowOutput,
  ...summaryOutput,
  destinations: z.array(z.object({ destination: referenceOutput, ...summaryOutput })),
  items: z.array(deliveryEventRowSchema),
  pageInfo: pageInfoSchema,
});

export default Cli.command({
  outputPolicy: "agent-only",
  description:
    "Show a Monitoring Subscription's delivery outcomes and individual deliveries over the last 14 days",
  output,
  args: z.object({ subscription: nonBlank.describe("ID of the subscription") }),
  options: z.object({
    ...windowOptions("14d"),
    destination: nonBlank.optional().describe("Only deliveries to this destination ID"),
    ...deliveryEventFlags(),
    ...documentOptions(),
  }),
  alias: { output: "o" },
  examples: [
    {
      description: "Outcomes for the last day",
      args: { subscription: "<subscription-id>" },
      options: { since: "1d" },
    },
    {
      description: "Failed deliveries to one destination",
      args: { subscription: "<subscription-id>" },
      options: { destination: "<destination-id>", status: "failed" },
    },
  ],
  async run(context) {
    const {
      args: { subscription },
      options: { destination, status, ...options },
    } = context;

    try {
      const window = resolveDeliveryWindow(options);
      let summary: Metrics["summary"] | undefined;
      const { items: destinations } = await collectPages<DestinationMetrics>(
        async (after) => {
          const { monitoringSubscriptionDeliveryMetrics } = await withFeatureFlagError(() =>
            gqlRequest({
              document: GET_MONITORING_SUBSCRIPTION_DELIVERIES,
              variables: { id: subscription, ...window, after },
            }),
          );
          const metrics = requireResource(monitoringSubscriptionDeliveryMetrics, "Subscription");
          summary = metrics.summary;
          return metrics.destinations;
        },
        { all: true },
      );

      const subscriptionId = requireRawId("MonitoringSubscription", "subscription", subscription);
      const { events, pageInfo } = await fetchDeliveryEvents({
        window,
        conditions: deliveryConditions({ subscriptionId, destinationId: destination, status }),
        flags: options,
      });
      const summaryDocument = {
        id: subscription,
        ...window,
        ...toSummary(requireResource(summary, "Subscription")),
        destinations: destinations.map(({ destination: ref, summary: destinationSummary }) => ({
          destination: ref,
          ...toSummary(destinationSummary),
        })),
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
                    command: "monitoring subscriptions deliveries",
                    description: "Fetch the next page of deliveries",
                    args: { subscription },
                    options: {
                      ...nextPageOptions(options, pageInfo.endCursor),
                      ...(options.since !== undefined ? { since: options.since } : {}),
                      ...(options.until !== undefined ? { until: options.until } : {}),
                      ...(destination !== undefined ? { destination } : {}),
                      ...(status !== undefined ? { status } : {}),
                    },
                  },
                ],
              },
            }
          : undefined,
      );
    } catch (error) {
      return context.error(requestFailure(error, "SUBSCRIPTION_DELIVERIES_FAILED", true));
    }
  },
});
