import { z } from "incur";
import { type Document, isNode, LineCounter, parseDocument } from "yaml";
import { writeCommandOutput } from "../../command.js";
import { ValidationError } from "../../errors.js";
import { fs, readStdin } from "../../fs.js";
import { getRuntimeEnvironment } from "../../runtime.js";

export const INPUT_FILE_ALIAS = { file: "f" } as const;

export const inputFileOption = () => ({
  file: z
    .string()
    .optional()
    .describe("Read configuration from a JSON or YAML file, or - to read from stdin"),
});

type LoadInputFileOptions<S extends z.ZodType> = {
  /** Omit to validate the overrides alone, so commands accept the same fields as flags. */
  file?: string;
  schema: S;
  /** Values set by flags. They take precedence over the same fields in the file. */
  overrides?: Record<string, unknown>;
  /** Updates treat an explicit null as clearing the stored value, so warn about each one. */
  warnOnNull?: boolean;
};

type Path = ReadonlyArray<string | number>;

const ENV_REFERENCE = /^\$\{([A-Za-z_][A-Za-z0-9_]*)\}$/;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const formatPath = (path: Path): string =>
  path.reduce<string>(
    (result, segment) =>
      typeof segment === "number"
        ? `${result}[${segment}]`
        : result
          ? `${result}.${segment}`
          : segment,
    "",
  ) || "(root)";

const readSource = async (file: string): Promise<string> => {
  if (file === "-") return readStdin();
  try {
    return await fs.readFile(file, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    throw new ValidationError({
      message:
        code === "ENOENT"
          ? `File not found: ${file}`
          : `Could not read ${file}: ${(error as Error).message}`,
    });
  }
};

type ParsedSource = { value: unknown; lineOf: (path: Path) => number | undefined };

const parseSource = (text: string, label: string): ParsedSource => {
  const lineCounter = new LineCounter();
  const document = parseDocument(text, { lineCounter, prettyErrors: false });
  const [syntaxError] = document.errors;
  if (syntaxError) {
    const { line, col } = lineCounter.linePos(syntaxError.pos[0]);
    throw new ValidationError({
      message: `Could not parse ${label} (line ${line}, column ${col}): ${syntaxError.message}`,
    });
  }
  return { value: document.toJS(), lineOf: (path) => lineOfPath(document, lineCounter, path) };
};

// Fields that are absent from the file, such as ones a flag supplies, fall back to the
// nearest ancestor that is present.
const lineOfPath = (
  document: Document,
  lineCounter: LineCounter,
  path: Path,
): number | undefined => {
  for (let length = path.length; length >= 0; length -= 1) {
    const node = length === 0 ? document.contents : document.getIn(path.slice(0, length), true);
    const offset = isNode(node) ? node.range?.[0] : undefined;
    if (offset !== undefined) return lineCounter.linePos(offset).line;
  }
  return undefined;
};

const describeField = (path: Path, lineOf: ParsedSource["lineOf"]): string => {
  const line = lineOf(path);
  return line === undefined ? formatPath(path) : `${formatPath(path)} (line ${line})`;
};

const walk = (
  value: unknown,
  path: Path,
  visit: (value: unknown, path: Path) => unknown,
): unknown => {
  const replaced = visit(value, path);
  if (replaced !== value) return replaced;
  if (Array.isArray(value)) return value.map((item, index) => walk(item, [...path, index], visit));
  if (isPlainObject(value))
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, walk(item, [...path, key], visit)]),
    );
  return value;
};

const findNulls = (value: unknown): Path[] => {
  const paths: Path[] = [];
  walk(value, [], (item, path) => {
    if (item === null) paths.push(path);
    return item;
  });
  return paths;
};

// A flag replaces its whole field, so the file's value there is never used and must not be
// validated, warned about, or resolved.
const overriddenPaths = (overrides: Record<string, unknown>, prefix: Path = []): Path[] =>
  Object.entries(overrides).flatMap(([key, value]) =>
    value === undefined
      ? []
      : isPlainObject(value)
        ? overriddenPaths(value, [...prefix, key])
        : [[...prefix, key]],
  );

const isOverridden = (path: Path, overridden: Path[]): boolean =>
  overridden.some((leaf) => leaf.length <= path.length && leaf.every((key, i) => key === path[i]));

// Only values that are entirely a reference are substituted, so payload templates that
// contain "${...}" text are never rewritten.
const interpolateEnvironment = (
  value: unknown,
  environment: NodeJS.ProcessEnv,
  lineOf: ParsedSource["lineOf"],
  overridden: Path[],
): unknown => {
  const missing: string[] = [];
  const result = walk(value, [], (item, path) => {
    if (typeof item !== "string" || isOverridden(path, overridden)) return item;
    const name = ENV_REFERENCE.exec(item)?.[1];
    if (name === undefined) return item;
    const resolved = environment[name];
    if (resolved === undefined) {
      missing.push(`${describeField(path, lineOf)}: environment variable ${name} is not set`);
      return item;
    }
    return resolved;
  });
  if (missing.length > 0) throw new ValidationError({ message: missing.join("\n") });
  return result;
};

export const mergeOverrides = (
  base: Record<string, unknown>,
  overrides: Record<string, unknown>,
): Record<string, unknown> => {
  const merged = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue;
    const existing = merged[key];
    merged[key] =
      isPlainObject(existing) && isPlainObject(value) ? mergeOverrides(existing, value) : value;
  }
  return merged;
};

export const loadInputFile = async <S extends z.ZodType>({
  file,
  schema,
  overrides = {},
  warnOnNull = false,
}: LoadInputFileOptions<S>): Promise<z.output<S>> => {
  const label = file === "-" ? "stdin" : file;
  const { value: parsed, lineOf } =
    file === undefined
      ? { value: {}, lineOf: () => undefined }
      : parseSource(await readSource(file), label ?? "");
  if (!isPlainObject(parsed))
    throw new ValidationError({ message: `${label} must contain an object at the top level` });

  const overridden = overriddenPaths(overrides);
  const merged = mergeOverrides(parsed, overrides);

  if (warnOnNull)
    for (const path of findNulls(merged).filter((path) => !isOverridden(path, overridden)))
      writeCommandOutput(
        `Warning: ${describeField(path, lineOf)} is null and will clear the stored value. Remove the key to leave it unchanged.`,
        "stderr",
      );

  const resolved = interpolateEnvironment(merged, getRuntimeEnvironment(), lineOf, overridden);
  const result = schema.safeParse(resolved);
  if (!result.success)
    throw new ValidationError({
      message: result.error.issues
        .map((issue) => `${describeField(issue.path as Path, lineOf)}: ${issue.message}`)
        .join("\n"),
    });
  return result.data;
};
