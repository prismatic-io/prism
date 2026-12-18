import { Cli, z } from "incur";
import type { ListMonitoringSubscriptionsQuery } from "../../../graphql/monitoring/listMonitoringSubscriptions.generated.js";
import { ListMonitoringSubscriptionsDocument as LIST_MONITORING_SUBSCRIPTIONS } from "../../../graphql/monitoring/listMonitoringSubscriptions.generated.js";
import { gqlRequest } from "../../../graphql.js";
import { requestFailure } from "../../../utils/failure.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { collectPages, nextPageOptions } from "../../../utils/pagination.js";
import { paginationFlags, printTable, tableFlags } from "../../../utils/table.js";
import { pageInfoSchema } from "../../../utils/validation.js";
import { subscriptionRowSchema } from "./schemas.js";

type SubscriptionNode = NonNullable<
  ListMonitoringSubscriptionsQuery["monitoringSubscriptions"]["nodes"][number]
>;

export const describeScopes = (scopes: SubscriptionNode["scopes"]) =>
  scopes.length === 0
    ? "all"
    : scopes
        .map(
          ({ effect, targetType, targetName }) =>
            `${effect.toLowerCase()} ${targetType.toLowerCase()}: ${targetName ?? "(unavailable)"}`,
        )
        .join("; ");

export default Cli.command({
  outputPolicy: "agent-only",
  description: "List Monitoring Subscriptions",
  output: z.object({ items: z.array(subscriptionRowSchema), pageInfo: pageInfoSchema }),
  options: z.object({
    search: z.string().optional().describe("Only subscriptions whose name contains this text"),
    destination: z
      .string()
      .optional()
      .describe("Only subscriptions that deliver to this destination ID"),
    ...tableFlags(),
    ...paginationFlags(),
  }),
  alias: { search: "s" },
  async run(context) {
    const { options: flags } = context;

    try {
      const { items, pageInfo } = await collectPages<SubscriptionNode>(
        async (after) => {
          const { monitoringSubscriptions } = await withFeatureFlagError(() =>
            gqlRequest({
              document: LIST_MONITORING_SUBSCRIPTIONS,
              variables: {
                after,
                first: flags.first,
                search: flags.search,
                destination: flags.destination,
              },
            }),
          );
          return {
            nodes: monitoringSubscriptions.nodes.filter(
              (node): node is SubscriptionNode => node !== null,
            ),
            pageInfo: monitoringSubscriptions.pageInfo,
          };
        },
        { after: flags.after, all: flags.all === true || !context.agent },
      );

      const result = printTable(
        items,
        {
          id: { minWidth: 8, extended: true },
          name: {},
          description: { extended: true },
          active: {},
          scope: { get: ({ scopes }) => describeScopes(scopes) },
          events: {
            get: ({ eventTypes }) =>
              eventTypes.map(({ entity, eventType }) => `${entity}.${eventType}`).join(", "),
          },
          destinations: {
            get: ({ destinations }) => destinations.map(({ name }) => name).join(", "),
          },
        },
        { ...flags },
      );
      return context.ok(
        { ...result, pageInfo },
        context.agent && pageInfo.hasNextPage && pageInfo.endCursor
          ? {
              cta: {
                commands: [
                  {
                    command: "monitoring subscriptions list",
                    description: "Fetch the next page of subscriptions",
                    options: {
                      ...nextPageOptions(flags, pageInfo.endCursor),
                      ...(flags.search !== undefined ? { search: flags.search } : {}),
                      ...(flags.destination !== undefined
                        ? { destination: flags.destination }
                        : {}),
                    },
                  },
                ],
              },
            }
          : undefined,
      );
    } catch (error) {
      return context.error(requestFailure(error, "SUBSCRIPTION_LIST_FAILED", true));
    }
  },
});
