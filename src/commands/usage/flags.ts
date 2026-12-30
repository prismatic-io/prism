import { Errors, z } from "incur";
import { InstanceType } from "../../graphql/schema.generated.js";
import { parseTime } from "../../utils/search/window.js";

const DAY_MS = 86_400_000;

/** The UTC day (YYYY-MM-DD) of a date or an API timestamp. */
export const utcDay = (value: Date | string) => new Date(value).toISOString().slice(0, 10);

const daysBefore = (day: string, days: number) =>
  utcDay(new Date(Date.parse(`${day}T00:00:00Z`) - days * DAY_MS));

// The first UTC day of each period, which ends today. The Utilization page uses the same rules.
const periods = {
  "current-month": (today: string) => `${today.slice(0, 7)}-01`,
  "last-14-days": (today: string) => daysBefore(today, 13),
  "last-7-days": (today: string) => daysBefore(today, 6),
};

export type UsagePeriod = keyof typeof periods;
const DEFAULT_PERIOD: UsagePeriod = "current-month";

export const periodOptions = () => ({
  period: z
    .enum(Object.keys(periods) as [UsagePeriod, ...UsagePeriod[]])
    .optional()
    .describe(`Named UTC period (default ${DEFAULT_PERIOD})`)
    .meta({ cli: { exclusive: ["since", "until"] } }),
  since: z
    .string()
    .optional()
    .describe(
      "First UTC day of a custom range: a date (2026-11-01) or a duration in days or weeks before today (30d, 8w)",
    ),
  until: z
    .string()
    .optional()
    .describe("Last UTC day of a custom range, included: a date or a duration (default today)"),
});

const MAX_FILTER_IDS = 100;

const idList = (description: string) =>
  z
    .array(z.string())
    .optional()
    .describe(`${description}; repeat the option for more than one (at most ${MAX_FILTER_IDS})`);

const instanceTypes = {
  integration: InstanceType.Integration,
  workflow: InstanceType.Workflow,
} as const;

type UsageInstanceType = keyof typeof instanceTypes;

export const usageScopeOptions = () => ({
  customer: idList("Only include usage of this customer ID"),
  integration: idList(
    "Narrow integration usage to this integration ID (all versions); workflow usage is not narrowed",
  ),
  workflow: idList(
    "Narrow workflow usage to this workflow ID (all versions); integration usage is not narrowed",
  ),
  instance: idList("Only include usage of this instance ID"),
  type: z
    .enum(Object.keys(instanceTypes) as [UsageInstanceType, ...UsageInstanceType[]])
    .optional()
    .describe("Only include usage of integration instances or of workflows (default both)"),
});

/** The help hint of the usage commands: how filters combine. */
export const usageScopeHint = `Repeat --customer, --integration, --workflow or --instance to include more than one ID, at most ${MAX_FILTER_IDS} of each: --customer A --customer B includes the usage of customer A or B. Filters of different options must all match, except that --integration narrows only integration usage and --workflow only workflow usage: --integration A includes the usage of A and of all workflows. Add --type integration for the usage of A alone.`;

type ScopeOption = "customer" | "integration" | "workflow" | "instance";

export type UsageFlags = {
  period?: UsagePeriod;
  since?: string;
  until?: string;
  type?: UsageInstanceType;
} & Partial<Record<ScopeOption, string[]>>;

export type UsageArguments = {
  timestampGte: string;
  timestampLte: string;
  customers: string[] | null;
  integrations: string[] | null;
  workflows: string[] | null;
  instances: string[] | null;
  instanceType: InstanceType | null;
};

const invalidPeriod = (message: string) =>
  new Errors.IncurError({
    code: "INVALID_USAGE_PERIOD",
    exitCode: 2,
    retryable: false,
    message,
    hint: "Use a date such as 2026-11-01 or a duration in days such as 30d.",
  });

const invalidFilter = (message: string, hint: string) =>
  new Errors.IncurError({
    code: "INVALID_USAGE_FILTER",
    exitCode: 2,
    retryable: false,
    message,
    hint,
  });

function filterIds(option: ScopeOption, values: string[] | undefined): string[] | null {
  if (values === undefined || values.length === 0) return null;
  const ids = [...new Set(values)];
  const blank = ids.find((id) => !/\S/.test(id));
  if (blank !== undefined)
    throw invalidFilter(`--${option} needs an ID.`, `Give an ID after --${option}.`);
  // IDs have no commas, so a comma means a list that the CLI does not split.
  const listed = ids.find((id) => id.includes(","));
  if (listed !== undefined)
    throw invalidFilter(
      `--${option} takes one ID, not '${listed}'.`,
      `Repeat --${option} for each ID.`,
    );
  if (ids.length > MAX_FILTER_IDS)
    throw invalidFilter(
      `--${option} takes at most ${MAX_FILTER_IDS} IDs; ${ids.length} were given.`,
      "Give fewer IDs, or run the command for each group of IDs.",
    );
  return ids;
}

function parseUsageDate(value: string, now: Date): string {
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const date = new Date(`${text}T00:00:00Z`);
    if (!Number.isNaN(date.getTime()) && utcDay(date) === text) return text;
  } else if (/^\d+\s*[dw]$/i.test(text)) {
    return utcDay(parseTime(text, now));
  }
  throw invalidPeriod(`Cannot use '${value}' as a usage date. Usage has whole UTC days.`);
}

export function toUsageArguments(flags: UsageFlags, now = new Date()): UsageArguments {
  const scope = {
    customers: filterIds("customer", flags.customer),
    integrations: filterIds("integration", flags.integration),
    workflows: filterIds("workflow", flags.workflow),
    instances: filterIds("instance", flags.instance),
    instanceType: flags.type === undefined ? null : instanceTypes[flags.type],
  };
  const today = utcDay(now);
  if (flags.since === undefined && flags.until !== undefined)
    throw invalidPeriod("--until needs --since.");
  const first =
    flags.since === undefined
      ? periods[flags.period ?? DEFAULT_PERIOD](today)
      : parseUsageDate(flags.since, now);
  const last = flags.until === undefined ? today : parseUsageDate(flags.until, now);
  // Both ends are included; the API widens the range to whole intervals.
  return {
    timestampGte: `${first}T00:00:00.000Z`,
    timestampLte: `${last}T23:59:59.999Z`,
    ...scope,
  };
}

export const periodName = (flags: UsageFlags) =>
  flags.since === undefined ? (flags.period ?? DEFAULT_PERIOD) : "custom";

export const isFiltered = (args: UsageArguments) =>
  args.customers !== null ||
  args.integrations !== null ||
  args.workflows !== null ||
  args.instances !== null ||
  args.instanceType !== null;

/** The usage options as the user gave them, to repeat in a next-page command. */
export const usageOptionValues = (flags: UsageFlags): Record<string, string | string[]> =>
  Object.fromEntries(
    (
      [
        "period",
        "since",
        "until",
        "customer",
        "integration",
        "workflow",
        "instance",
        "type",
      ] as const
    ).flatMap((key) => (flags[key] === undefined ? [] : [[key, flags[key]]])),
  );
