import { z } from "incur";

export const warningsOutput = { warnings: z.array(z.string()).optional() };

// Incur appends CTA values verbatim. Preserve shell arguments and the selected
// profile at the transport boundary, while commands declare native CTAs.
export const quoteArgument = (value: unknown) =>
  typeof value !== "string" || /^[-A-Za-z0-9_./:@%+=,]+$/.test(value)
    ? value
    : `'${value.replaceAll("'", "'\\''")}'`;

export function prepareCta(cta: unknown, profile?: string): unknown {
  if (!cta || typeof cta !== "object" || !("commands" in cta) || !Array.isArray(cta.commands))
    return cta;
  const entries = (values: unknown) =>
    values && typeof values === "object" ? Object.entries(values) : [];
  const quoteValues = (values: unknown) =>
    values && typeof values === "object"
      ? Object.fromEntries(
          entries(values)
            .filter(([, value]) => !Array.isArray(value))
            .map(([key, value]) => [key, quoteArgument(value)]),
        )
      : values;
  // incur renders one value per option key, so each value of a list option is written into the command.
  const repeatedOptions = (values: unknown) =>
    entries(values)
      .flatMap(([key, value]) =>
        Array.isArray(value) ? value.map((item) => ` --${key} ${quoteArgument(item)}`) : [],
      )
      .join("");
  return {
    ...cta,
    commands: cta.commands.map((command) =>
      typeof command === "string"
        ? command
        : {
            ...command,
            command: `${command.command}${repeatedOptions(command.options)}`,
            args: quoteValues(command.args),
            options: quoteValues(profile ? { profile, ...command.options } : command.options),
          },
    ),
  };
}
