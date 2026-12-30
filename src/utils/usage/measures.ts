import type { UsageSummaryQuery } from "../../graphql/usage/usageSummary.generated.js";

type UsageMeasures = UsageSummaryQuery["usageMetrics"]["totals"];

const round = (value: number, digits: number) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/** GB-seconds, as the Utilization tab shows compute. */
export const gbSecs = (mbSecs: string) => round(Number(mbSecs) / 1024, 2);

export const percent = (fraction: number) => round(fraction * 100, 2);

export const shareOf = (part: string, whole: string) =>
  Number(whole) === 0 ? 0 : percent(Number(part) / Number(whole));

export const measureValues = (measures: UsageMeasures) => ({
  computeGbSecs: gbSecs(measures.spendMbSecs),
  usageComputeGbSecs: gbSecs(measures.usageSpendMbSecs),
  executions: Number(measures.executionCount),
  usageExecutions: Number(measures.usageExecutionCount),
  failedExecutions: Number(measures.failedExecutionCount),
  usageFailedExecutions: Number(measures.usageFailedExecutionCount),
  steps: Number(measures.stepCount),
  usageSteps: Number(measures.usageStepCount),
});

export const measureColumns = {
  computeGbSecs: { header: "Compute (GB-sec)" },
  usageComputeGbSecs: { header: "Usage Compute (GB-sec)", extended: true },
  executions: {},
  usageExecutions: { extended: true },
  failedExecutions: { header: "Failed" },
  usageFailedExecutions: { header: "Usage Failed", extended: true },
  steps: {},
  usageSteps: { extended: true },
};

export const measureFields = [
  "computeGbSecs",
  "usageComputeGbSecs",
  "executions",
  "usageExecutions",
  "failedExecutions",
  "usageFailedExecutions",
  "steps",
  "usageSteps",
] as const;
