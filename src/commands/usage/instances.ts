import { Cli, z } from "incur";
import { commandGlobals, writeCommandOutput, writeCommandStatus } from "../../command.js";
import {
  UsageInstancesDocument as USAGE_INSTANCES,
  type UsageInstancesQuery,
} from "../../graphql/usage/usageInstances.generated.js";
import { quoteArgument, warningsOutput } from "../../output.js";
import { requestFailure } from "../../utils/failure.js";
import { checkPageCursor, nextPageCta, nextPageOptions } from "../../utils/pagination.js";
import { paginationFlags, printTable, tableFlags, tableOutputSchema } from "../../utils/table.js";
import {
  measureColumns,
  measureFields,
  measureValues,
  percent,
} from "../../utils/usage/measures.js";
import { usageRequest } from "../../utils/usage/request.js";
import {
  periodOptions,
  toUsageArguments,
  usageOptionValues,
  usageScopeHint,
  usageScopeOptions,
} from "./flags.js";

const { computeGbSecs, ...otherMeasureColumns } = measureColumns;

type UsageRow = UsageInstancesQuery["usageMetrics"]["byInstance"]["nodes"][number];

const MAX_PAGE_SIZE = 100;
// The API pages through at most this many rows of one report: it refuses a later cursor.
const MAX_OFFSET = 100_000;

// The API's cursors are Relay offset cursors ("arrayconnection:<offset>" in base64).
const cursorOffset = (cursor: string) => {
  const match = /^arrayconnection:(\d+)$/.exec(Buffer.from(cursor, "base64").toString("utf8"));
  return match ? Number(match[1]) : undefined;
};

const pickProfile = (): Record<string, string> => {
  const { profile } = commandGlobals();
  return profile ? { profile } : {};
};

const commandLine = (options: Record<string, string | number | string[]>) =>
  [
    "prism usage:instances",
    ...Object.entries({ ...options, ...pickProfile() }).flatMap(([key, value]) =>
      (Array.isArray(value) ? value : [value]).map(
        (item) => `--${key} ${quoteArgument(String(item))}`,
      ),
    ),
  ].join(" ");

export default Cli.command({
  outputPolicy: "agent-only",
  description: "Show usage per instance in a period, the highest compute first",
  output: tableOutputSchema(
    [
      "instanceName",
      "customerName",
      "integrationName",
      "type",
      "share",
      ...measureFields,
      "instanceId",
      "customerId",
      "integrationId",
      "instanceIsDeleted",
      "customerIsDeleted",
      "integrationIsDeleted",
    ],
    true,
  ).extend(warningsOutput),
  examples: [
    {
      description: "The 10 instances with the most compute in the last 7 days:",
      options: { period: "last-7-days", first: 10 },
    },
    {
      description: "The workflows with the most compute in the last 90 days:",
      options: { since: "90d", type: "workflow" },
    },
    {
      description: "Every instance with usage in the current month:",
      options: { period: "current-month", all: true },
    },
  ],
  hint: usageScopeHint,
  options: z.object({
    ...tableFlags(),
    ...paginationFlags(),
    first: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_PAGE_SIZE)
      .optional()
      .describe(
        `Maximum number of instances per API page (default 25, or ${MAX_PAGE_SIZE} with --all)`,
      ),
    ...periodOptions(),
    ...usageScopeOptions(),
  }),
  async run(context) {
    const { options: flags } = context;
    const variables = toUsageArguments(flags);
    const all = flags.all === true;
    const first = flags.first ?? (all ? MAX_PAGE_SIZE : null);
    try {
      const nodes: UsageRow[] = [];
      let after = flags.after ?? null;
      const seen = new Set<string>(after ? [after] : []);
      let pageInfo: { hasNextPage: boolean; endCursor: string | null };
      let atOffsetLimit: boolean;
      do {
        const { usageMetrics } = await usageRequest(
          USAGE_INSTANCES,
          { ...variables, first, after },
          { waitForRateLimit: all },
        );
        const page = usageMetrics.byInstance;
        nodes.push(...page.nodes);
        checkPageCursor(page.pageInfo, seen);
        pageInfo = {
          hasNextPage: page.pageInfo.hasNextPage,
          endCursor: page.pageInfo.endCursor ?? null,
        };
        after = pageInfo.endCursor;
        atOffsetLimit =
          pageInfo.hasNextPage && after !== null && (cursorOffset(after) ?? 0) >= MAX_OFFSET;
      } while (all && pageInfo.hasNextPage && !atOffsetLimit);

      const human =
        !context.agent && !context.formatExplicit && !flags.csv && flags.output === undefined;
      const named = (name: string | null, deleted: boolean) =>
        human && deleted && name ? `${name} (deleted)` : name;
      const rows = nodes.map((node) => ({
        ...node,
        type: node.instanceType.toLowerCase(),
        share: percent(node.shareOfSpend),
        ...measureValues(node.measures),
      }));
      const result = printTable(
        rows,
        {
          instanceName: {
            header: "Instance",
            get: (row) => named(row.instanceName, row.instanceIsDeleted),
          },
          customerName: {
            header: "Customer",
            get: (row) => named(row.customerName, row.customerIsDeleted),
          },
          integrationName: {
            header: "Integration",
            get: (row) => named(row.integrationName, row.integrationIsDeleted),
          },
          type: {},
          computeGbSecs,
          share: { header: "Share (%)" },
          ...otherMeasureColumns,
          instanceId: { extended: true },
          customerId: { extended: true },
          integrationId: { extended: true },
          instanceIsDeleted: { extended: true },
          customerIsDeleted: { extended: true },
          integrationIsDeleted: { extended: true },
        },
        { ...flags },
      );

      if (atOffsetLimit) {
        writeCommandOutput(
          `Stopped at ${MAX_OFFSET.toLocaleString("en-US")} instances, the most that the usage API pages through. Add a filter or choose a shorter period to see the rest.`,
          "stderr",
        );
        return context.ok({ ...result, pageInfo });
      }
      const usageOptions = usageOptionValues(flags);
      if (pageInfo.hasNextPage && pageInfo.endCursor && !all)
        writeCommandStatus(
          `More instances have usage. Next page: ${commandLine({ ...usageOptions, ...nextPageOptions(flags, pageInfo.endCursor) })}`,
        );
      return context.ok(
        { ...result, pageInfo },
        nextPageCta(
          "usage instances",
          undefined,
          flags,
          pageInfo,
          context.agent,
          "Fetch the next page of instance usage",
          usageOptions,
        ),
      );
    } catch (error) {
      return context.error(requestFailure(error, "USAGE_INSTANCES_FAILED", true));
    }
  },
});
