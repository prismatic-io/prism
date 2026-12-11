import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import { gqlRequest } from "../../../graphql.js";
import { runCommand } from "../../../test-command.js";
import RunCommand from "./run.js";

vi.mock("../../../graphql.js", async (original) => ({
  ...(await original()),
  gqlRequest: vi.fn(),
}));

it.each([
  ["integrationId", "integration", "Integration"],
  ["instanceId", "instance", "Instance"],
])("reports a missing %s as NOT_FOUND", async (flag, field, label) => {
  vi.mocked(gqlRequest).mockResolvedValue({ [field]: null });
  await expect(
    runCommand(RunCommand, [
      "--agent",
      "--yes",
      `--${flag}`,
      "missing",
      "--connectionKey",
      "connection",
      process.execPath,
    ]),
  ).rejects.toMatchObject({ code: "NOT_FOUND", exitCode: 1, message: `${label} not found` });
});

it.each([JSON.stringify({ session: "session-value" }), { session: "session-value" }])(
  "preserves connection metadata %j in native subprocess events",
  async (meta) => {
    vi.mocked(gqlRequest).mockResolvedValue({
      integration: {
        testConfigVariables: {
          nodes: [
            {
              requiredConfigVariable: { key: "connection" },
              inputs: { nodes: [{ name: "token", value: "test-token" }] },
              meta,
            },
          ],
        },
      },
    });
    const directory = await mkdtemp(path.join(tmpdir(), "prism-dev-run-stream-"));
    const script = path.join(directory, "child.cjs");
    try {
      await writeFile(
        script,
        'const connection = JSON.parse(process.env.PRISMATIC_CONNECTION_VALUE); console.log(connection.fields.token + ":" + connection.session); setTimeout(() => console.error("diagnostic"), 50);',
      );
      const events = await runCommand(RunCommand, [
        "--agent",
        "--yes",
        "--integrationId",
        "integration-id",
        "--connectionKey",
        "connection",
        process.execPath,
        script,
      ]);
      expect(events).toEqual([
        { type: "stdout", data: "test-token:session-value\n" },
        { type: "stderr", data: "diagnostic\n" },
        { type: "completed", exitCode: 0 },
      ]);
      for (const event of events as unknown[])
        expect(RunCommand.output?.safeParse(event).success).toBe(true);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
);

it.each([
  { connection: { key: "oauth2" }, scopedConfigVariable: null },
  { connection: null, scopedConfigVariable: { connection: { key: "oauth2" } } },
])("includes the connection key and config variable key for %j", async (source) => {
  vi.mocked(gqlRequest).mockResolvedValue({
    instance: {
      configVariables: {
        nodes: [
          {
            requiredConfigVariable: { key: "Slack Connection", ...source },
            inputs: { nodes: [{ name: "token", value: "test-token" }] },
            meta: null,
          },
        ],
      },
    },
  });
  const directory = await mkdtemp(path.join(tmpdir(), "prism-dev-run-key-"));
  const script = path.join(directory, "child.cjs");
  try {
    await writeFile(script, "process.stdout.write(process.env.PRISMATIC_CONNECTION_VALUE);");
    const events = await runCommand(RunCommand, [
      "--agent",
      "--yes",
      "--instanceId",
      "instance-id",
      "--connectionKey",
      "Slack Connection",
      process.execPath,
      script,
    ]);
    expect(JSON.parse((events as { data: string }[])[0].data)).toEqual({
      key: "oauth2",
      configVarKey: "Slack Connection",
      fields: { token: "test-token" },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it.each([{}, { integrationId: "integration", instanceId: "instance" }])(
  "rejects ambiguous connection origins in the native schema: %j",
  async (origins) => {
    expect(RunCommand.options?.safeParse({ connectionKey: "connection", ...origins }).success).toBe(
      false,
    );
    const argv = Object.entries(origins).flatMap(([key, value]) => [`--${key}`, value]);
    await expect(
      runCommand(RunCommand, [
        "--agent",
        "--yes",
        "--connectionKey",
        "connection",
        ...argv,
        "node",
      ]),
    ).rejects.toThrow(/Exactly one/);
    expect(gqlRequest).not.toHaveBeenCalled();
  },
);
