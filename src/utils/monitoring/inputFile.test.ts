// biome-ignore-all lint/suspicious/noTemplateCurlyInString: environment references are literal text in these fixtures
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "incur";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { writeCommandOutput } from "../../command.js";
import { readStdin } from "../../fs.js";
import { loadInputFile, mergeOverrides } from "./inputFile.js";

vi.mock(import("../../command.js"), async (importOriginal) => ({
  ...(await importOriginal()),
  writeCommandOutput: vi.fn(),
}));
vi.mock(import("../../fs.js"), async (importOriginal) => ({
  ...(await importOriginal()),
  readStdin: vi.fn(),
}));

const schema = z.object({
  name: z.string(),
  config: z.object({ url: z.string(), secret: z.string().nullable().optional() }).optional(),
  scopes: z.array(z.object({ targetId: z.string() })).optional(),
});

let directory: string;
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "prism-input-file-"));
});
afterAll(() => rm(directory, { recursive: true, force: true }));

const writeInput = async (name: string, contents: string) => {
  const path = join(directory, name);
  await writeFile(path, contents);
  return path;
};

describe("loadInputFile", () => {
  it("loads YAML", async () => {
    const file = await writeInput("a.yml", "name: Alerts\nconfig:\n  url: https://x.test\n");
    await expect(loadInputFile({ file, schema })).resolves.toEqual({
      name: "Alerts",
      config: { url: "https://x.test" },
    });
  });

  it("loads JSON, including tab indentation that YAML rejects", async () => {
    const file = await writeInput("a.json", '{\n\t"name": "Alerts"\n}');
    await expect(loadInputFile({ file, schema })).resolves.toEqual({ name: "Alerts" });
  });

  it("validates the overrides alone when no file is given", async () => {
    await expect(loadInputFile({ schema, overrides: { name: "Flags only" } })).resolves.toEqual({
      name: "Flags only",
    });
    await expect(loadInputFile({ schema, overrides: {} })).rejects.toThrow(/^name: /);
  });

  it("reads stdin for -", async () => {
    vi.mocked(readStdin).mockResolvedValue("name: From stdin");
    await expect(loadInputFile({ file: "-", schema })).resolves.toEqual({ name: "From stdin" });
  });

  it("lets overrides win over the file, merging nested objects", async () => {
    const file = await writeInput(
      "b.yml",
      "name: File\nconfig:\n  url: https://file.test\n  secret: s\n",
    );
    await expect(
      loadInputFile({
        file,
        schema,
        overrides: { name: "Flag", config: { url: "https://flag.test" }, scopes: undefined },
      }),
    ).resolves.toEqual({ name: "Flag", config: { url: "https://flag.test", secret: "s" } });
  });

  it("substitutes values that are entirely an environment reference", async () => {
    vi.stubEnv("MONITORING_SECRET", "whsec_abc");
    const file = await writeInput(
      "c.yml",
      "name: Alerts\nconfig:\n  url: https://x.test\n  secret: ${MONITORING_SECRET}\n",
    );
    const result = await loadInputFile({ file, schema });
    expect(result.config?.secret).toBe("whsec_abc");
  });

  it("ignores an unset environment reference when a flag supplies the value", async () => {
    vi.stubEnv("MONITORING_SECRET", undefined);
    const file = await writeInput(
      "o.yml",
      "name: Alerts\nconfig:\n  url: https://x.test\n  secret: ${MONITORING_SECRET}\n",
    );
    const result = await loadInputFile({
      file,
      schema,
      overrides: { config: { secret: "from-flag" } },
    });
    expect(result.config).toEqual({ url: "https://x.test", secret: "from-flag" });
  });

  it("names the field and variable when a referenced variable is unset", async () => {
    vi.stubEnv("MONITORING_SECRET", undefined);
    const file = await writeInput(
      "e.yml",
      "name: Alerts\nconfig:\n  url: https://x.test\n  secret: ${MONITORING_SECRET}\n",
    );
    await expect(loadInputFile({ file, schema })).rejects.toThrow(
      "config.secret (line 4): environment variable MONITORING_SECRET is not set",
    );
  });

  it("names the field path for schema violations", async () => {
    const file = await writeInput("f.yml", "name: Alerts\nscopes:\n  - targetId: 1\n");
    await expect(loadInputFile({ file, schema })).rejects.toThrow(
      /^scopes\[0\]\.targetId \(line 3\): /,
    );
  });

  it("reports the line and column of syntax errors", async () => {
    const file = await writeInput("g.yml", "name: Alerts\nconfig: [unclosed\n");
    await expect(loadInputFile({ file, schema })).rejects.toThrow(/line \d+, column \d+/);
  });

  it("rejects duplicate keys", async () => {
    const file = await writeInput("m.yml", "name: a\nname: b\n");
    await expect(loadInputFile({ file, schema })).rejects.toThrow(/line 2, column 1/);
  });

  describe("warnOnNull", () => {
    it("warns once per explicit null on update", async () => {
      const file = await writeInput(
        "i.yml",
        "name: Alerts\nconfig:\n  url: https://x.test\n  secret: null\n",
      );
      await loadInputFile({ file, schema, warnOnNull: true });
      expect(writeCommandOutput).toHaveBeenCalledExactlyOnceWith(
        "Warning: config.secret (line 4) is null and will clear the stored value. Remove the key to leave it unchanged.",
        "stderr",
      );
    });

    it("stays quiet about a null that a flag replaces", async () => {
      const file = await writeInput(
        "p.yml",
        "name: Alerts\nconfig:\n  url: https://x.test\n  secret: null\n",
      );
      await loadInputFile({
        file,
        schema,
        overrides: { config: { secret: "from-flag" } },
        warnOnNull: true,
      });
      expect(writeCommandOutput).not.toHaveBeenCalled();
    });

    it("stays quiet when disabled or when keys are omitted", async () => {
      const withNull = await writeInput("j.yml", "name: Alerts\nconfig:\n  url: u\n  secret: ~\n");
      await loadInputFile({ file: withNull, schema });
      const omitted = await writeInput("k.yml", "name: Alerts\n");
      await loadInputFile({ file: omitted, schema, warnOnNull: true });
      expect(writeCommandOutput).not.toHaveBeenCalled();
    });
  });
});

describe("mergeOverrides", () => {
  it("replaces arrays and skips undefined overrides", () => {
    expect(
      mergeOverrides({ a: [1, 2], b: { c: 1 }, d: 1 }, { a: [3], b: { e: 2 }, d: undefined }),
    ).toEqual({ a: [3], b: { c: 1, e: 2 }, d: 1 });
  });
});
