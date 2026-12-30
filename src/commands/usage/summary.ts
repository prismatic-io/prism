import { Cli, z } from "incur";
import { UsageSummaryDocument as USAGE_SUMMARY } from "../../graphql/usage/usageSummary.generated.js";
import { requestFailure } from "../../utils/failure.js";
import { gbSecs, shareOf } from "../../utils/usage/measures.js";
import { usageRequest } from "../../utils/usage/request.js";
import {
  isFiltered,
  periodName,
  periodOptions,
  toUsageArguments,
  usageScopeHint,
  usageScopeOptions,
  utcDay,
} from "./flags.js";

export default Cli.command({
  description: "Show the usage totals of a period, as the Utilization tab shows them",
  output: z.object({
    period: z.string(),
    interval: z
      .enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"])
      .describe("The interval that the API chose for the period"),
    startDate: z
      .string()
      .describe("First UTC day of the first interval (the period widened to whole intervals)"),
    endDate: z.string().describe("Last UTC day of the last interval"),
    computeGbSecs: z.number(),
    usageComputeGbSecs: z.number(),
    executions: z.number().int(),
    usageExecutions: z.number().int(),
    failedExecutions: z.number().int(),
    steps: z.number().int(),
    unfilteredComputeGbSecs: z
      .number()
      .optional()
      .describe("Compute of all usage you can read in the period, without the filters"),
    unfilteredExecutions: z.number().int().optional(),
    shareOfCompute: z
      .number()
      .optional()
      .describe("Filtered compute as a percent of the unfiltered compute"),
  }),
  examples: [
    { description: "Usage of the current month:" },
    {
      description: "Usage of one customer in the last 14 days:",
      options: { period: "last-14-days", customer: ["Q3VzdG9tZXI6..."] },
    },
    {
      description: "Usage of one workflow alone in the current month:",
      options: { workflow: ["V29ya2Zsb3c6..."], type: "workflow" },
    },
  ],
  hint: usageScopeHint,
  options: z.object({ ...periodOptions(), ...usageScopeOptions() }),
  async run(context) {
    const { options: flags } = context;
    const variables = toUsageArguments(flags);
    const filtered = isFiltered(variables);
    try {
      const { usageMetrics: usage } = await usageRequest(USAGE_SUMMARY, {
        ...variables,
        filtered,
      });
      const { totals } = usage;
      const unfiltered = usage.unfilteredTotals;
      return context.ok({
        period: periodName(flags),
        interval: usage.interval,
        startDate: utcDay(usage.timestampGte),
        endDate: utcDay(usage.timestampLte),
        computeGbSecs: gbSecs(totals.spendMbSecs),
        usageComputeGbSecs: gbSecs(totals.usageSpendMbSecs),
        executions: Number(totals.executionCount),
        usageExecutions: Number(totals.usageExecutionCount),
        failedExecutions: Number(totals.failedExecutionCount),
        steps: Number(totals.stepCount),
        ...(unfiltered
          ? {
              unfilteredComputeGbSecs: gbSecs(unfiltered.spendMbSecs),
              unfilteredExecutions: Number(unfiltered.executionCount),
              shareOfCompute: shareOf(totals.spendMbSecs, unfiltered.spendMbSecs),
            }
          : {}),
      });
    } catch (error) {
      return context.error(requestFailure(error, "USAGE_SUMMARY_FAILED", true));
    }
  },
});
