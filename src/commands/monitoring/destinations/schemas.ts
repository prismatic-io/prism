import { z } from "incur";
import { ValidationError } from "../../../errors.js";
import { withoutNullish } from "../../../utils/monitoring/document.js";
import { nonBlank } from "../../../utils/validation.js";

const webhookUrl = z.url({ protocol: /^https$/, message: "Must be an https URL" });
const headers = z.record(z.string(), z.string());

// get emits these alongside the editable fields; update -f accepts and ignores them.
const readOnlyFields = {
  id: z.string().optional(),
  type: z.string().optional(),
  members: z.array(z.unknown()).optional(),
  groups: z.array(z.unknown()).optional(),
};

export const destinationDocumentSchema = z.strictObject({
  ...readOnlyFields,
  name: nonBlank,
  config: z.strictObject({
    webhook: z.strictObject({
      url: webhookUrl,
      headers: headers.optional(),
      secret: z.string().optional(),
    }),
  }),
});

// A null headers or secret clears the stored value, so updates accept it deliberately.
export const destinationUpdateSchema = z.strictObject({
  ...readOnlyFields,
  name: nonBlank.optional(),
  config: z
    .strictObject({
      webhook: z.strictObject({
        url: webhookUrl.optional(),
        headers: headers.nullable().optional(),
        secret: z.string().nullable().optional(),
      }),
    })
    .optional(),
});

export const destinationRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: z.string(),
    url: z.string(),
  })
  .partial();

export const destinationDocumentOutput = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  config: z
    .object({
      webhook: z.object({
        url: z.string(),
        headers: z.record(z.string(), z.string()).optional(),
        secret: z.string().optional(),
      }),
    })
    .optional(),
  members: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
  groups: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
});

export const parseHeaderFlags = (
  flags: string[] | undefined,
): Record<string, string> | undefined => {
  if (!flags?.length) return undefined;
  return Object.fromEntries(
    flags.map((flag) => {
      const separator = flag.indexOf("=");
      if (separator <= 0)
        throw new ValidationError({ message: `Header "${flag}" must look like Key=Value` });
      return [flag.slice(0, separator).trim(), flag.slice(separator + 1).trim()];
    }),
  );
};

type WebhookFlags = {
  name?: string;
  url?: string;
  header?: string[];
  secret?: string;
};

export const flagOverrides = ({ name, url, header, secret }: WebhookFlags) => {
  const webhook = withoutNullish({ url, secret, headers: parseHeaderFlags(header) });
  return withoutNullish({
    name,
    config: Object.keys(webhook).length > 0 ? { webhook } : undefined,
  });
};

// The API takes headers as a JSON string, but documents and flags use an object.
export const webhookInput = (webhook: {
  url?: string;
  headers?: Record<string, string> | null;
  secret?: string | null;
}) => ({
  ...webhook,
  ...(webhook.headers === undefined
    ? {}
    : { headers: webhook.headers === null ? null : JSON.stringify(webhook.headers) }),
});

export const parseApiHeaders = (value: unknown): Record<string, string> | undefined => {
  if (value == null) return undefined;
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : undefined;
};
