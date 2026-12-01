import { afterEach, describe, expect, it, vi } from "vitest";
import * as diagnostics from "../../command.js";
import { runCommand } from "../../test-command.js";
import type { ComponentDefinition } from "../../utils/component/index.js";
import * as prompts from "../../utils/prompts.js";
import ImportCommand from "./import.js";

vi.mock(import("../../fs.js"), () => ({
  exists: vi.fn(),
  fs: {
    readFile: vi.fn(),
  },
}));

vi.mock(import("../../utils/integration/import.js"), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    importYamlIntegration: vi.fn(() => Promise.resolve("imported-integration-id")),
    importCodeNativeIntegration: vi.fn(() =>
      Promise.resolve({ integrationId: "imported-cni-id", componentId: "comp_1" }),
    ),
    getIntegrationDefinition: vi.fn(() =>
      Promise.resolve(`
configPages:
  - elements:
      - value: "existingVar"
`),
    ),
    extractYAMLFromPath: vi.fn(() =>
      Promise.resolve(`
configPages:
  - elements:
      - value: "existingVar"
`),
    ),
    loadCodeNativeIntegrationEntryPoint: vi.fn(() =>
      Promise.resolve({
        entrypoint: "/project/dist/index.js",
        componentKey: "cni",
        flowCount: 1,
        integrationDefinition: `
configPages:
  - elements:
      - value: "existingVar"
`,
        componentDefinition: {} as unknown as ComponentDefinition,
      }),
    ),
  };
});

vi.mock(import("../../utils/integration/open.js"), () => ({
  openIntegration: vi.fn(() => Promise.resolve()),
}));

vi.mock(import("../../utils/availability.js"), async (original) => ({
  ...(await original()),
  waitForIntegrationImport: vi.fn(async () => true),
}));

describe("ImportCommand", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("replace flow with config var warnings", () => {
    it("should warn and prompt when replacing removes config vars", async () => {
      const { exists } = await import("../../fs.js");
      vi.mocked(exists).mockResolvedValue(true);

      const { getIntegrationDefinition, extractYAMLFromPath } = await import(
        "../../utils/integration/import.js"
      );

      // Existing integration has a var that the new one doesn't
      vi.mocked(getIntegrationDefinition).mockResolvedValue(`
configPages:
  - elements:
      - value: "existingVar"
      - value: "missingVar"
`);

      vi.mocked(extractYAMLFromPath).mockResolvedValue(`
configPages:
  - elements:
      - value: "existingVar"
`);

      const warnSpy = vi.spyOn(diagnostics, "writeCommandOutput").mockImplementation(() => {});
      const confirmSpy = vi.spyOn(prompts, "confirm").mockResolvedValue(false);

      await expect(
        runCommand(ImportCommand, ["--path", "/valid/path.yaml", "-i", "existing-id", "--replace"]),
      ).rejects.toThrow(/Import canceled/);

      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("missingVar"), "stderr");
      expect(confirmSpy).toHaveBeenCalled();
    });
  });

  describe("Code Native import", () => {
    it("passes the default prerequisite timeout to Code Native import", async () => {
      const { importCodeNativeIntegration } = await import("../../utils/integration/import.js");
      const logSpy = vi.spyOn(diagnostics, "writeCommandStatus").mockImplementation(() => {});

      const result = await runCommand(ImportCommand, []);

      expect(importCodeNativeIntegration).toHaveBeenCalledWith(
        undefined,
        false,
        undefined,
        {
          timeoutSeconds: 300,
        },
        undefined,
      );
      expect(logSpy).toHaveBeenCalledWith("imported-cni-id");
      expect(result).toEqual({ integrationId: "imported-cni-id", componentId: "comp_1" });
    });

    it("should pass test API keys to Code Native import", async () => {
      const { importCodeNativeIntegration } = await import("../../utils/integration/import.js");
      vi.spyOn(diagnostics, "writeCommandStatus").mockImplementation(() => {});

      await runCommand(ImportCommand, ["--test-api-key", 'myFlow="key123"']);

      expect(importCodeNativeIntegration).toHaveBeenCalledWith(
        undefined,
        false,
        ['myFlow="key123"'],
        { timeoutSeconds: 300 },
        undefined,
      );
    });

    it.each([{ flags: [] }, { flags: ["--no-wait"] }])(
      "passes the prerequisite timeout with flags %j",
      async ({ flags }) => {
        const { importCodeNativeIntegration } = await import("../../utils/integration/import.js");
        await runCommand(ImportCommand, [...flags, "--wait-timeout", "600"]);
        expect(importCodeNativeIntegration).toHaveBeenCalledWith(
          undefined,
          false,
          undefined,
          {
            timeoutSeconds: 600,
          },
          undefined,
        );
      },
    );

    it("passes agent provenance through import metadata", async () => {
      const { importCodeNativeIntegration } = await import("../../utils/integration/import.js");
      await runCommand(ImportCommand, ["--agent", "--yes", "--no-wait"]);
      expect(importCodeNativeIntegration).toHaveBeenCalledWith(
        undefined,
        false,
        undefined,
        { timeoutSeconds: 300 },
        { provenance: { modified: "prism-agent" } },
      );
    });

    it("does not publish a component for YAML imports", async () => {
      const { exists } = await import("../../fs.js");
      vi.mocked(exists).mockResolvedValue(true);
      vi.spyOn(diagnostics, "writeCommandStatus").mockImplementation(() => {});

      const result = await runCommand(ImportCommand, ["--path", "/valid/path.yaml"]);

      const { importCodeNativeIntegration } = await import("../../utils/integration/import.js");
      expect(importCodeNativeIntegration).not.toHaveBeenCalled();
      expect(result).toEqual({ integrationId: "imported-integration-id" });
    });
  });

  describe("open flag", () => {
    it("should open integration in designer when open flag is provided", async () => {
      const { exists } = await import("../../fs.js");
      vi.mocked(exists).mockResolvedValue(true);

      const { openIntegration } = await import("../../utils/integration/open.js");
      vi.spyOn(diagnostics, "writeCommandStatus").mockImplementation(() => {});

      await runCommand(ImportCommand, ["--path", "/valid/path.yaml", "--open"]);

      expect(openIntegration).toHaveBeenCalledWith("imported-integration-id");
    });
  });
});
