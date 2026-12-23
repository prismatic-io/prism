import { Cli, z } from "incur";
import { assertMutationAllowed } from "../../../command.js";
import { ValidationError } from "../../../errors.js";
import { AddMonitoringDestinationSubscriptionsDocument as ADD_MONITORING_DESTINATION_SUBSCRIPTIONS } from "../../../graphql/monitoring/addMonitoringDestinationSubscriptions.generated.js";
import type { ListMonitoringDestinationSubscriptionsQuery } from "../../../graphql/monitoring/listMonitoringDestinationSubscriptions.generated.js";
import { ListMonitoringDestinationSubscriptionsDocument as LIST_MONITORING_DESTINATION_SUBSCRIPTIONS } from "../../../graphql/monitoring/listMonitoringDestinationSubscriptions.generated.js";
import { RemoveMonitoringDestinationSubscriptionsDocument as REMOVE_MONITORING_DESTINATION_SUBSCRIPTIONS } from "../../../graphql/monitoring/removeMonitoringDestinationSubscriptions.generated.js";
import { gqlRequest, requireOperationResult } from "../../../graphql.js";
import { requestFailure } from "../../../utils/failure.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { collectPages, nextPageOptions } from "../../../utils/pagination.js";
import { paginationFlags, printTable, tableFlags } from "../../../utils/table.js";
import { nonBlank, pageInfoSchema } from "../../../utils/validation.js";

type SubscriptionNode = NonNullable<
  ListMonitoringDestinationSubscriptionsQuery["monitoringSubscriptions"]["nodes"][number]
>;

const rowSchema = z.object({ id: z.string(), name: z.string(), active: z.boolean() }).partial();

export default Cli.command({
  outputPolicy: "agent-only",
  description: "List the Monitoring Subscriptions that deliver to a destination",
  output: z.object({
    items: z.array(rowSchema),
    pageInfo: pageInfoSchema,
    added: z.array(z.string()).optional(),
    removed: z.array(z.string()).optional(),
  }),
  args: z.object({ destination: nonBlank.describe("ID of the destination") }),
  options: z.object({
    add: z.array(nonBlank).optional().describe("ID of a subscription to link (repeatable)"),
    remove: z.array(nonBlank).optional().describe("ID of a subscription to unlink (repeatable)"),
    ...tableFlags(),
    ...paginationFlags(),
  }),
  async run(context) {
    const {
      args: { destination },
      options: { add, remove, ...flags },
    } = context;

    try {
      if (add?.some((id) => remove?.includes(id)))
        throw new ValidationError({ message: "A subscription cannot be both added and removed" });
      if (add?.length || remove?.length) {
        assertMutationAllowed(context);
        const failure = "The destination's subscriptions were not changed";
        if (add?.length) {
          const response = await withFeatureFlagError(() =>
            gqlRequest({
              document: ADD_MONITORING_DESTINATION_SUBSCRIPTIONS,
              variables: { id: destination, subscriptionIds: add },
            }),
          );
          requireOperationResult(
            response.addMonitoringDestinationSubscriptions?.monitoringDestination,
            failure,
          );
        }
        if (remove?.length) {
          const response = await withFeatureFlagError(() =>
            gqlRequest({
              document: REMOVE_MONITORING_DESTINATION_SUBSCRIPTIONS,
              variables: { id: destination, subscriptionIds: remove },
            }),
          );
          requireOperationResult(
            response.removeMonitoringDestinationSubscriptions?.monitoringDestination,
            failure,
          );
        }
      }

      const { items, pageInfo } = await collectPages<SubscriptionNode>(
        async (after) => {
          const { monitoringSubscriptions } = await withFeatureFlagError(() =>
            gqlRequest({
              document: LIST_MONITORING_DESTINATION_SUBSCRIPTIONS,
              variables: { destination, after, first: flags.first },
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
        { id: { minWidth: 8, extended: true }, name: {}, active: {} },
        { ...flags },
      );
      return context.ok(
        {
          ...result,
          pageInfo,
          ...(add?.length ? { added: add } : {}),
          ...(remove?.length ? { removed: remove } : {}),
        },
        context.agent && pageInfo.hasNextPage && pageInfo.endCursor
          ? {
              cta: {
                commands: [
                  {
                    command: "monitoring destinations subscriptions",
                    description: "Fetch the next page of subscriptions",
                    args: { destination },
                    options: nextPageOptions(flags, pageInfo.endCursor),
                  },
                ],
              },
            }
          : undefined,
      );
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_SUBSCRIPTIONS_FAILED", true));
    }
  },
});
