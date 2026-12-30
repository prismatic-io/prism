import { Cli, z } from "incur";
import { UsageTimelineDocument as USAGE_TIMELINE } from "../../graphql/usage/usageTimeline.generated.js";
import { requestFailure } from "../../utils/failure.js";
import { printTable, tableFlags, tableOutputSchema } from "../../utils/table.js";
import { measureColumns, measureFields, measureValues } from "../../utils/usage/measures.js";
import { usageRequest } from "../../utils/usage/request.js";
import {
  periodOptions,
  toUsageArguments,
  usageScopeHint,
  usageScopeOptions,
  utcDay,
} from "./flags.js";

export default Cli.command({
  outputPolicy: "agent-only",
  description:
    "Show usage per day, week, month, or year of a period, one row per interval with zeros for intervals without usage",
  output: tableOutputSchema(["intervalStart", ...measureFields]),
  examples: [
    {
      description: "Usage per day of the last 7 days, as CSV:",
      options: { period: "last-7-days", csv: true },
    },
    {
      description: "Usage per day of one integration in November 2026:",
      options: { since: "2026-11-01", until: "2026-11-30", integration: ["SW50ZWdyYXRpb246..."] },
    },
  ],
  hint: usageScopeHint,
  options: z.object({ ...tableFlags(), ...periodOptions(), ...usageScopeOptions() }),
  async run(context) {
    const { options: flags } = context;
    const variables = toUsageArguments(flags);
    try {
      const { usageMetrics: usage } = await usageRequest(USAGE_TIMELINE, variables);
      const rows = usage.intervals.map(({ timestamp, measures }) => ({
        intervalStart: utcDay(timestamp),
        ...measureValues(measures),
      }));
      return context.ok(
        printTable(
          rows,
          { intervalStart: { header: "Interval Start" }, ...measureColumns },
          { ...flags },
        ),
      );
    } catch (error) {
      return context.error(requestFailure(error, "USAGE_TIMELINE_FAILED", true));
    }
  },
});
