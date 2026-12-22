// biome-ignore-all lint/suspicious/noTemplateCurlyInString: environment references are literal text in these fixtures
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { TEST_PRISMATIC_URL } from "../../../../vitest.setup.js";
import { writeCommandOutput } from "../../../command.js";
import { runCommand } from "../../../test-command.js";
import Create from "./create.js";
import Delete from "./delete.js";
import Get from "./get.js";
import Update from "./update.js";

vi.mock(import("../../../command.js"), async (importOriginal) => ({
  ...(await importOriginal()),
  writeCommandOutput: vi.fn(),
}));

const api = graphql.link(`${TEST_PRISMATIC_URL}/api`);
const server = setupServer();
const variables: Record<string, Record<string, unknown>> = {};
const capture = (name: string, received: Record<string, unknown>) => {
  variables[name] = received;
};

let directory: string;
beforeAll(async () => {
  server.listen({ onUnhandledRequest: "error" });
  directory = await mkdtemp(join(tmpdir(), "prism-destinations-"));
});
afterEach(() => {
  server.resetHandlers();
  for (const key of Object.keys(variables)) delete variables[key];
});
afterAll(async () => {
  server.close();
  await rm(directory, { recursive: true, force: true });
});

const writeInput = async (name: string, contents: string) => {
  const path = join(directory, name);
  await writeFile(path, contents);
  return path;
};

const webhook = (overrides: Record<string, unknown> = {}) => ({
  id: "dest-1",
  name: "On-call",
  type: "WEBHOOK_ENDPOINT",
  config: {
    url: "https://example.com/hook",
    headers: JSON.stringify({ "X-Team": "sre" }),
    secret: "whsec_abc",
    redacted: false,
  },
  members: [],
  groups: [],
  ...overrides,
});

const mutationResult = (field: string, id = "dest-1") =>
  HttpResponse.json({ data: { [field]: { monitoringDestination: { id }, errors: [] } } });

describe("monitoring destinations create", () => {
  const useCreate = () =>
    server.use(
      api.mutation("createMonitoringDestination", ({ variables: received }) => {
        capture("create", received);
        return mutationResult("createMonitoringDestination");
      }),
    );

  it("builds the config from flags and sends headers as a JSON string", async () => {
    useCreate();
    await expect(
      runCommand(Create, [
        "--agent",
        "--yes",
        "--name",
        "On-call",
        "--url",
        "https://example.com/hook",
        "--header",
        "X-Team=sre",
        "--secret",
        "s3cret",
      ]),
    ).resolves.toEqual({ destinationId: "dest-1" });
    expect(variables.create).toEqual({
      name: "On-call",
      config: {
        webhook: { url: "https://example.com/hook", headers: '{"X-Team":"sre"}', secret: "s3cret" },
      },
    });
  });

  it("generates and returns a signing secret, with a note, when none is given", async () => {
    useCreate();
    server.use(
      api.mutation("generateMonitoringSigningSecret", () =>
        HttpResponse.json({
          data: { generateMonitoringSigningSecret: { secret: "whsec_new", errors: [] } },
        }),
      ),
    );
    await expect(
      runCommand(Create, ["--agent", "--yes", "--name", "X", "--url", "https://example.com/hook"]),
    ).resolves.toEqual({ destinationId: "dest-1", secret: "whsec_new" });
    expect(variables.create).toMatchObject({ config: { webhook: { secret: "whsec_new" } } });
    expect(writeCommandOutput).toHaveBeenCalledWith(
      expect.stringContaining("Store the signing secret now"),
      "stderr",
    );
  });

  it("reads a file, takes the secret from the environment, and lets flags win", async () => {
    useCreate();
    vi.stubEnv("DESTINATION_SECRET", "from-env");
    const file = await writeInput(
      "create.yml",
      "name: From file\nconfig:\n  webhook:\n    url: https://example.com/file\n    secret: ${DESTINATION_SECRET}\n",
    );
    await runCommand(Create, ["--agent", "--yes", "-f", file, "--name", "From flag"]);
    expect(variables.create).toEqual({
      name: "From flag",
      config: { webhook: { url: "https://example.com/file", secret: "from-env" } },
    });
  });

  it.each([
    [
      ["--name", "X", "--url", "http://insecure.test"],
      /config\.webhook\.url: Must be an https URL/,
    ],
    [
      ["--name", "X", "--url", "https://example.com/hook", "--header", "no-equals"],
      /must look like Key=Value/,
    ],
  ])("rejects invalid input %j", async (flags, message) => {
    await expect(runCommand(Create, ["--agent", "--yes", ...flags])).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      message: expect.stringMatching(message),
    });
  });

  it("maps a disabled feature to FEATURE_NOT_ENABLED", async () => {
    server.use(
      api.mutation("createMonitoringDestination", () =>
        HttpResponse.json({
          data: {
            createMonitoringDestination: {
              monitoringDestination: null,
              errors: [
                {
                  field: "__all__",
                  messages: ["This feature is not yet enabled for your organization."],
                },
              ],
            },
          },
        }),
      ),
    );
    await expect(
      runCommand(Create, [
        "--agent",
        "--yes",
        "--name",
        "X",
        "--url",
        "https://example.com/hook",
        "--secret",
        "s3cret",
      ]),
    ).rejects.toMatchObject({ code: "FEATURE_NOT_ENABLED", retryable: false });
  });
});

describe("monitoring destinations get", () => {
  const respond = (destination: unknown) =>
    server.use(
      api.query("getMonitoringDestination", () =>
        HttpResponse.json({ data: { monitoringDestination: destination } }),
      ),
    );

  it("returns the configuration in the shape update -f accepts", async () => {
    respond(webhook());
    await expect(runCommand(Get, ["--agent", "dest-1"])).resolves.toEqual({
      id: "dest-1",
      name: "On-call",
      type: "WEBHOOK_ENDPOINT",
      config: {
        webhook: {
          url: "https://example.com/hook",
          headers: { "X-Team": "sre" },
          secret: "whsec_abc",
        },
      },
    });
  });

  it("omits hidden credentials and says why instead of emitting nulls", async () => {
    respond(
      webhook({
        config: { url: "https://example.com/hook", headers: null, secret: null, redacted: true },
      }),
    );
    const result = await runCommand(Get, ["--agent", "dest-1"]);
    expect(result).toMatchObject({ config: { webhook: { url: "https://example.com/hook" } } });
    expect(JSON.stringify(result)).not.toContain("secret");
    expect(writeCommandOutput).toHaveBeenCalledWith(
      expect.stringContaining("hidden for your role"),
      "stderr",
    );
  });

  it("lists group members and omits config for groups", async () => {
    respond(webhook({ type: "GROUP", config: null, members: [{ id: "dest-2", name: "Pager" }] }));
    await expect(runCommand(Get, ["--agent", "dest-1"])).resolves.toEqual({
      id: "dest-1",
      name: "On-call",
      type: "GROUP",
      members: [{ id: "dest-2", name: "Pager" }],
    });
  });

  it("fails with NOT_FOUND for an unknown destination", async () => {
    respond(null);
    await expect(runCommand(Get, ["--agent", "missing"])).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("monitoring destinations update", () => {
  const useUpdate = () =>
    server.use(
      api.mutation("updateMonitoringDestination", ({ variables: received }) => {
        capture("update", received);
        return mutationResult("updateMonitoringDestination");
      }),
    );

  it("sends only the fields given", async () => {
    useUpdate();
    await runCommand(Update, ["--agent", "--yes", "dest-1", "--url", "https://example.com/new"]);
    expect(variables.update).toEqual({
      id: "dest-1",
      config: { webhook: { url: "https://example.com/new" } },
    });
  });

  it("warns about an explicit null and sends it, which clears the value", async () => {
    useUpdate();
    const file = await writeInput("clear.yml", "config:\n  webhook:\n    secret: null\n");
    await runCommand(Update, ["--agent", "--yes", "dest-1", "-f", file]);
    expect(writeCommandOutput).toHaveBeenCalledWith(
      expect.stringContaining("config.webhook.secret (line 3) is null and will clear"),
      "stderr",
    );
    expect(variables.update).toEqual({ id: "dest-1", config: { webhook: { secret: null } } });
  });

  it("refuses a file that describes a different destination", async () => {
    const file = await writeInput("other.yml", "id: dest-9\nname: Other\n");
    await expect(
      runCommand(Update, ["--agent", "--yes", "dest-1", "-f", file]),
    ).rejects.toMatchObject({
      message: "The file describes destination dest-9, not dest-1",
    });
  });

  it("requires at least one field", async () => {
    await expect(runCommand(Update, ["--agent", "--yes", "dest-1"])).rejects.toMatchObject({
      message: "Provide at least one field to update",
    });
  });
});

describe("monitoring destinations delete", () => {
  it("deletes and confirms", async () => {
    server.use(
      api.mutation("deleteMonitoringDestination", () =>
        mutationResult("deleteMonitoringDestination"),
      ),
    );
    await expect(runCommand(Delete, ["--agent", "--yes", "dest-1"])).resolves.toEqual({
      destinationId: "dest-1",
      deleted: true,
    });
  });

  it("refuses to delete without --yes when it cannot ask", async () => {
    await expect(runCommand(Delete, ["--agent", "dest-1"])).rejects.toMatchObject({
      code: "CONFIRMATION_REQUIRED",
    });
  });

  it("does not report success when the API returns no record", async () => {
    server.use(
      api.mutation("deleteMonitoringDestination", () =>
        HttpResponse.json({
          data: { deleteMonitoringDestination: { monitoringDestination: null, errors: [] } },
        }),
      ),
    );
    await expect(runCommand(Delete, ["--agent", "--yes", "dest-1"])).rejects.toMatchObject({
      code: "DESTINATION_DELETE_FAILED",
    });
  });
});
