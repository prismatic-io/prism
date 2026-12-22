import { z } from "incur";
import { isAgentExecution, writeCommandOutput } from "../../command.js";
import { dumpYaml } from "../serialize.js";

export const documentOptions = () => ({
  output: z
    .enum(["json", "yaml"])
    .optional()
    .describe("Print the configuration as JSON or YAML, in the shape accepted by update -f"),
});

/** Agents receive the returned object, so only people get the rendered document. */
export const printDocument = (
  document: Record<string, unknown>,
  { output = "yaml" }: { output?: "json" | "yaml" },
) => {
  if (isAgentExecution()) return;
  writeCommandOutput(output === "json" ? JSON.stringify(document, null, 2) : dumpYaml(document));
};

export const warn = (message: string) => writeCommandOutput(`Warning: ${message}`, "stderr");

export const warnCredentialsRedacted = () =>
  warn(
    "Headers and secret are hidden for your role, so they are omitted. Updating with this output leaves them unchanged.",
  );

/** Documents list only what is set, so writing one back never sends an explicit null. */
export const withoutNullish = <T extends Record<string, unknown>>(value: T): Partial<T> =>
  Object.fromEntries(Object.entries(value).filter(([, item]) => item != null)) as Partial<T>;
