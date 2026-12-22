import { Cli, z } from "incur";
import type { ListMonitoringDestinationsQuery } from "../../../graphql/monitoring/listMonitoringDestinations.generated.js";
import { ListMonitoringDestinationsDocument as LIST_MONITORING_DESTINATIONS } from "../../../graphql/monitoring/listMonitoringDestinations.generated.js";
import { gqlRequest } from "../../../graphql.js";
import { requestFailure } from "../../../utils/failure.js";
import { withFeatureFlagError } from "../../../utils/monitoring/featureFlag.js";
import { collectPages, nextPageOptions } from "../../../utils/pagination.js";
import { paginationFlags, printTable, tableFlags } from "../../../utils/table.js";
import { pageInfoSchema } from "../../../utils/validation.js";
import { destinationRowSchema } from "./schemas.js";

type DestinationNode = NonNullable<
  ListMonitoringDestinationsQuery["monitoringDestinations"]["nodes"][number]
>;

export default Cli.command({
  outputPolicy: "agent-only",
  description: "List Monitoring Destinations",
  output: z.object({ items: z.array(destinationRowSchema), pageInfo: pageInfoSchema }),
  options: z.object({
    search: z.string().optional().describe("Only destinations whose name contains this text"),
    ...tableFlags(),
    ...paginationFlags(),
  }),
  alias: { search: "s" },
  async run(context) {
    const { options: flags } = context;

    try {
      const { items, pageInfo } = await collectPages<DestinationNode>(
        async (after) => {
          const { monitoringDestinations } = await withFeatureFlagError(() =>
            gqlRequest({
              document: LIST_MONITORING_DESTINATIONS,
              variables: { after, first: flags.first, search: flags.search },
            }),
          );
          return {
            nodes: monitoringDestinations.nodes.filter(
              (node): node is DestinationNode => node !== null,
            ),
            pageInfo: monitoringDestinations.pageInfo,
          };
        },
        { after: flags.after, all: flags.all === true || !context.agent },
      );

      const result = printTable(
        items,
        {
          id: { minWidth: 8, extended: true },
          name: {},
          type: {},
          url: { get: ({ config }) => config?.url ?? "" },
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
                    command: "monitoring destinations list",
                    description: "Fetch the next page of destinations",
                    options: {
                      ...nextPageOptions(flags, pageInfo.endCursor),
                      ...(flags.search !== undefined ? { search: flags.search } : {}),
                    },
                  },
                ],
              },
            }
          : undefined,
      );
    } catch (error) {
      return context.error(requestFailure(error, "DESTINATION_LIST_FAILED", true));
    }
  },
});
