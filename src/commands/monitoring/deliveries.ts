import { z } from "incur";
import {
  ListMonitoringDeliveryEventsDocument as LIST_MONITORING_DELIVERY_EVENTS,
  type ListMonitoringDeliveryEventsQuery,
} from "../../graphql/monitoring/listMonitoringDeliveryEvents.generated.js";
import { EventOrderField, FilterOperator, OrderDirection } from "../../graphql/schema.generated.js";
import { gqlRequest } from "../../graphql.js";
import { withoutNullish } from "../../utils/monitoring/document.js";
import { withFeatureFlagError } from "../../utils/monitoring/featureFlag.js";
import { decodeGlobalId, encodeGlobalId } from "../../utils/monitoring/globalId.js";
import { collectPages } from "../../utils/pagination.js";
import { condition, toFilterGroups } from "../../utils/search/filters.js";
import { DAY_MS, resolveWindow } from "../../utils/search/window.js";
import { paginationFlags, printTable, tableFlags } from "../../utils/table.js";

// The API reports delivery outcomes for the last 14 days only.
const RETENTION_MS = 14 * DAY_MS;

export const resolveDeliveryWindow = (input: { since?: string; until?: string }) => {
  const { start, end } = resolveWindow(input, RETENTION_MS, { maxAgeMs: RETENTION_MS });
  return { since: start.toISOString(), until: end.toISOString() };
};

type Summary = {
  successCount: number;
  failureCount: number;
  statusCounts: Array<{
    statusCode?: number | null;
    succeeded: boolean;
    failureReason?: string | null;
    count: number;
  }>;
  lastFailure?: {
    timestamp: string;
    statusCode?: number | null;
    failureReason?: string | null;
    destination?: { id: string; name: string } | null;
    subscription?: { id: string; name: string } | null;
  } | null;
};

export const toSummary = ({ successCount, failureCount, statusCounts, lastFailure }: Summary) => ({
  successCount,
  failureCount,
  statusCounts: statusCounts.map((count) => withoutNullish(count)),
  ...(lastFailure
    ? {
        lastFailure: withoutNullish({
          ...lastFailure,
          destination: lastFailure.destination ?? undefined,
          subscription: lastFailure.subscription ?? undefined,
        }),
      }
    : {}),
});

const reference = z.object({ id: z.string(), name: z.string() });
const statusCount = z.object({
  statusCode: z.number().optional(),
  succeeded: z.boolean(),
  failureReason: z.string().optional(),
  count: z.number(),
});

export const summaryOutput = {
  successCount: z.number(),
  failureCount: z.number(),
  statusCounts: z.array(statusCount),
  lastFailure: z
    .object({
      timestamp: z.string(),
      statusCode: z.number().optional(),
      failureReason: z.string().optional(),
      destination: reference.optional(),
      subscription: reference.optional(),
    })
    .optional(),
};

export const windowOutput = { since: z.string(), until: z.string() };
export { reference as referenceOutput };

export const deliveryEventFlags = () => ({
  status: z
    .enum(["succeeded", "failed"])
    .optional()
    .describe("Only list deliveries that succeeded or failed"),
  ...tableFlags(),
  ...paginationFlags(),
});

type DeliveryNode = Extract<
  ListMonitoringDeliveryEventsQuery["events"]["nodes"][number],
  { __typename: "WebhookDeliveryEvent" }
>;

export const deliveryEventRowSchema = z
  .object({
    timestamp: z.string(),
    eventType: z.string(),
    destination: z.string(),
    status: z.string(),
    statusCode: z.number(),
    failureReason: z.string(),
    attempts: z.number(),
  })
  .partial();

export const deliveryConditions = ({
  subscriptionId,
  destinationId,
  status,
}: {
  subscriptionId?: string;
  destinationId?: string;
  status?: "succeeded" | "failed";
}) => [
  ...(subscriptionId ? [condition("subscriptionId", FilterOperator.Eq, subscriptionId)] : []),
  ...(destinationId ? [condition("destinationId", FilterOperator.Eq, destinationId)] : []),
  ...(status ? [condition("succeeded", FilterOperator.Eq, status === "succeeded")] : []),
];

// Delivery events name a destination by its legacy webhook-endpoint ID, which no other
// command accepts, so show the destination's own ID.
const destinationId = (id: string | null | undefined) => {
  const raw = id ? decodeGlobalId("WebhookEndpoint", id) : undefined;
  return raw ? encodeGlobalId("MonitoringDestination", raw) : (id ?? undefined);
};

export const fetchDeliveryEvents = async ({
  window,
  conditions,
  flags,
}: {
  window: { since: string; until: string };
  conditions: ReturnType<typeof deliveryConditions>;
  flags: { first?: number; after?: string; all?: boolean };
}) => {
  const { items, pageInfo } = await collectPages<DeliveryNode>(
    async (after) => {
      const { events } = await withFeatureFlagError(() =>
        gqlRequest({
          document: LIST_MONITORING_DELIVERY_EVENTS,
          variables: {
            ...window,
            after,
            first: flags.first,
            filterGroups: toFilterGroups(conditions),
            orderBy: { field: EventOrderField.Timestamp, direction: OrderDirection.Desc },
          },
        }),
      );
      return {
        nodes: events.nodes.filter(
          (node): node is DeliveryNode => node.__typename === "WebhookDeliveryEvent",
        ),
        pageInfo: events.pageInfo,
      };
    },
    { after: flags.after, all: flags.all === true },
  );
  return { events: items, pageInfo };
};

export const printDeliveryEvents = (
  events: DeliveryNode[],
  flags: Parameters<typeof printTable>[2],
) =>
  printTable(
    events,
    {
      timestamp: {},
      eventType: {},
      destination: { get: (event) => destinationId(event.destinationId) ?? "", extended: true },
      status: { get: (event) => (event.succeeded ? "succeeded" : "failed") },
      statusCode: { get: (event) => event.statusCode ?? "" },
      failureReason: { get: (event) => event.failureReason ?? "", extended: true },
      attempts: { get: (event) => event.attemptCount ?? "", extended: true },
    },
    flags,
  );
