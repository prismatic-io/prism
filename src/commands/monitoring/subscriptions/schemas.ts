import { z } from "incur";
import { ValidationError } from "../../../errors.js";
import {
  MonitoringScopeEffect,
  MonitoringScopeTargetType,
} from "../../../graphql/schema.generated.js";
import { withoutNullish } from "../../../utils/monitoring/document.js";
import { INPUT_FILE_ALIAS, inputFileOption } from "../../../utils/monitoring/inputFile.js";
import { nonBlank } from "../../../utils/validation.js";

const scope = z.strictObject({
  effect: z.enum(MonitoringScopeEffect),
  targetType: z.enum(MonitoringScopeTargetType),
  targetId: nonBlank,
  // get shows the target's name for readability; the API derives it from targetId.
  targetName: z.string().nullable().optional(),
});

const eventType = z.strictObject({
  entity: nonBlank,
  eventType: nonBlank,
  payloadTemplate: z.string().nullable().optional(),
});

// get emits these alongside the editable fields; update -f accepts and ignores them.
const readOnlyFields = {
  id: z.string().optional(),
  destinations: z.array(z.unknown()).optional(),
  warnings: z.array(z.unknown()).optional(),
};

const editableFields = {
  description: z.string().nullable().optional(),
  active: z.boolean().optional(),
  scopes: z.array(scope).optional(),
  eventTypes: z.array(eventType).optional(),
  destinationIds: z.array(nonBlank).optional(),
};

export const subscriptionDocumentSchema = z.strictObject({
  ...readOnlyFields,
  ...editableFields,
  name: nonBlank,
});

export const subscriptionUpdateSchema = z.strictObject({
  ...readOnlyFields,
  ...editableFields,
  name: nonBlank.optional(),
});

export const subscriptionRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    active: z.boolean(),
    scope: z.string(),
    events: z.string(),
    destinations: z.string(),
  })
  .partial();

const warningOutput = z.object({ code: z.string(), message: z.string() });

export const subscriptionDocumentOutput = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  active: z.boolean(),
  scopes: z.array(
    z.object({
      effect: z.string(),
      targetType: z.string(),
      targetId: z.string(),
      targetName: z.string().optional(),
    }),
  ),
  eventTypes: z.array(
    z.object({ entity: z.string(), eventType: z.string(), payloadTemplate: z.string().optional() }),
  ),
  destinationIds: z.array(z.string()),
  destinations: z.array(z.object({ id: z.string(), name: z.string() })),
  warnings: z.array(warningOutput).optional(),
});

const enumFlag = <T extends Record<string, string>>(
  label: string,
  enumeration: T,
  value: string,
): T[keyof T] => {
  const match = Object.values(enumeration).find((item) => item === value.toUpperCase());
  if (!match)
    throw new ValidationError({
      message: `${label} "${value}" must be one of: ${Object.values(enumeration)
        .map((item) => item.toLowerCase())
        .join(", ")}`,
    });
  return match as T[keyof T];
};

/** Parses "customer:<id>" into a scope with the given effect. */
export const parseScopeFlag = (effect: MonitoringScopeEffect, flag: string) => {
  const separator = flag.indexOf(":");
  const targetId = flag.slice(separator + 1);
  if (separator <= 0 || !targetId)
    throw new ValidationError({
      message: `Scope "${flag}" must look like customer:<id> or instance:<id>`,
    });
  return {
    effect,
    targetType: enumFlag("Scope target type", MonitoringScopeTargetType, flag.slice(0, separator)),
    targetId,
  };
};

/** Parses "execution.failed" into an entity and event type. */
export const parseEventFlag = (flag: string) => {
  const separator = flag.indexOf(".");
  if (separator <= 0 || separator === flag.length - 1)
    throw new ValidationError({ message: `Event "${flag}" must look like execution.failed` });
  return { entity: flag.slice(0, separator), eventType: flag.slice(separator + 1) };
};

type SubscriptionFlags = {
  name?: string;
  description?: string;
  active?: boolean;
  inactive?: boolean;
  include?: string[];
  exclude?: string[];
  event?: string[];
  destination?: string[];
};

export const flagOverrides = ({
  name,
  description,
  active,
  inactive,
  include,
  exclude,
  event,
  destination,
}: SubscriptionFlags) => {
  if (active && inactive)
    throw new ValidationError({ message: "Use either --active or --inactive, not both" });
  // The API rejects a target that appears twice, so exclusion wins here, before sending.
  const excluded = (exclude ?? []).map((flag) =>
    parseScopeFlag(MonitoringScopeEffect.Exclude, flag),
  );
  const targetKey = ({ targetType, targetId }: { targetType: string; targetId: string }) =>
    `${targetType}:${targetId}`;
  const excludedKeys = new Set(excluded.map(targetKey));
  const scopes =
    include || exclude
      ? [
          ...(include ?? [])
            .map((flag) => parseScopeFlag(MonitoringScopeEffect.Include, flag))
            .filter((scope) => !excludedKeys.has(targetKey(scope))),
          ...excluded,
        ]
      : undefined;
  return withoutNullish({
    name,
    description,
    active: inactive ? false : active,
    scopes,
    eventTypes: event?.map(parseEventFlag),
    destinationIds: destination,
  });
};

/** The API derives targetName, so it is not part of a scope input. */
export const scopeInput = (scopes: z.output<typeof scope>[] | undefined) =>
  scopes?.map(({ targetName: _targetName, ...rest }) => rest);

export const subscriptionFlags = () => ({
  ...inputFileOption(),
  name: nonBlank.optional().describe("Name of the subscription"),
  description: z.string().optional().describe("Notes about the subscription"),
  active: z.boolean().optional().describe("Deliver events"),
  inactive: z.boolean().optional().describe("Pause delivery"),
  include: z
    .array(z.string())
    .optional()
    .describe("Only deliver events for this customer:<id> or instance:<id> (repeatable)"),
  exclude: z
    .array(z.string())
    .optional()
    .describe(
      "Never deliver events for this customer:<id> or instance:<id>. Exclusion wins over --include (repeatable)",
    ),
  event: z
    .array(z.string())
    .optional()
    .describe("Event to deliver, such as execution.failed (repeatable)"),
  destination: z.array(z.string()).optional().describe("ID of a destination (repeatable)"),
});

export const subscriptionAlias = { ...INPUT_FILE_ALIAS, name: "n", description: "d" } as const;
