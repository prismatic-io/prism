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
import List from "./list.js";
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
  directory = await mkdtemp(join(tmpdir(), "prism-subscriptions-"));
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

const subscription = (overrides: Record<string, unknown> = {}) => ({
  id: "sub-1",
  name: "Acme deployments",
  description: null,
  active: true,
  scopes: [{ effect: "INCLUDE", targetType: "CUSTOMER", targetId: "cust-1", targetName: "Acme" }],
  eventTypes: [{ entity: "instance", eventType: "deployed", payloadTemplate: null }],
  destinations: [{ id: "dest-1", name: "On-call" }],
  warnings: [],
  ...overrides,
});

const mutationResult = (field: string, warnings: unknown[] = []) =>
  HttpResponse.json({
    data: { [field]: { monitoringSubscription: { id: "sub-1", warnings }, errors: [] } },
  });

const useGet = (record: unknown) =>
  server.use(
    api.query("getMonitoringSubscription", () =>
      HttpResponse.json({ data: { monitoringSubscription: record } }),
    ),
  );

describe("monitoring subscriptions list", () => {
  it("summarises scope, events, and destinations and passes filters through", async () => {
    server.use(
      api.query("listMonitoringSubscriptions", ({ variables: received }) => {
        capture("list", received);
        return HttpResponse.json({
          data: {
            monitoringSubscriptions: {
              nodes: [
                subscription({
                  scopes: [{ effect: "EXCLUDE", targetType: "INSTANCE", targetName: "Staging" }],
                }),
                subscription({ id: "sub-2", name: "Everything", scopes: [] }),
              ],
              pageInfo: { hasNextPage: false, endCursor: null },
            },
          },
        });
      }),
    );
    const result = await runCommand(List, [
      "--agent",
      "--search",
      "acme",
      "--destination",
      "dest-1",
    ]);
    expect(variables.list).toEqual({
      after: null,
      first: undefined,
      search: "acme",
      destination: "dest-1",
    });
    expect(result).toMatchObject({
      items: [
        {
          name: "Acme deployments",
          active: true,
          scope: "exclude instance: Staging",
          events: "instance.deployed",
          destinations: "On-call",
        },
        { name: "Everything", scope: "all" },
      ],
    });
  });
});

describe("monitoring subscriptions get", () => {
  it("returns the configuration in the shape update -f accepts", async () => {
    useGet(subscription());
    await expect(runCommand(Get, ["--agent", "sub-1"])).resolves.toEqual({
      id: "sub-1",
      name: "Acme deployments",
      active: true,
      scopes: [
        { effect: "INCLUDE", targetType: "CUSTOMER", targetId: "cust-1", targetName: "Acme" },
      ],
      eventTypes: [{ entity: "instance", eventType: "deployed" }],
      destinationIds: ["dest-1"],
      destinations: [{ id: "dest-1", name: "On-call" }],
    });
  });

  it("keeps an empty scope list, which means the whole organization, and surfaces warnings", async () => {
    useGet(
      subscription({
        scopes: [],
        warnings: [{ code: "EMPTY_DESTINATION_GROUP", message: "Group Pager has no members" }],
      }),
    );
    const result = await runCommand(Get, ["--agent", "sub-1"]);
    expect(result).toMatchObject({
      scopes: [],
      warnings: [{ code: "EMPTY_DESTINATION_GROUP", message: "Group Pager has no members" }],
    });
    expect(writeCommandOutput).toHaveBeenCalledWith(
      "Warning: Group Pager has no members",
      "stderr",
    );
  });

  it("fails with NOT_FOUND for an unknown subscription", async () => {
    useGet(null);
    await expect(runCommand(Get, ["--agent", "missing"])).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("monitoring subscriptions create", () => {
  const useCreate = (warnings: unknown[] = []) =>
    server.use(
      api.mutation("createMonitoringSubscription", ({ variables: received }) => {
        capture("create", received);
        return mutationResult("createMonitoringSubscription", warnings);
      }),
    );

  it("builds scopes, event types, and destinations from flags", async () => {
    useCreate();
    await expect(
      runCommand(Create, [
        "--agent",
        "--yes",
        "--name",
        "Acme deployments",
        "--include",
        "customer:cust-1",
        "--exclude",
        "instance:inst-1",
        "--event",
        "instance.deployed",
        "--destination",
        "dest-1",
      ]),
    ).resolves.toEqual({ subscriptionId: "sub-1" });
    expect(variables.create).toEqual({
      input: {
        name: "Acme deployments",
        scopes: [
          { effect: "INCLUDE", targetType: "CUSTOMER", targetId: "cust-1" },
          { effect: "EXCLUDE", targetType: "INSTANCE", targetId: "inst-1" },
        ],
        eventTypes: [{ entity: "instance", eventType: "deployed" }],
        destinationIds: ["dest-1"],
      },
    });
  });

  it("reads a file, drops read-only fields, and lets flags replace lists", async () => {
    useCreate();
    const file = await writeInput(
      "create.yml",
      [
        "name: From file",
        "active: false",
        "scopes:",
        "  - effect: INCLUDE",
        "    targetType: CUSTOMER",
        "    targetId: cust-1",
        "    targetName: Acme",
        "eventTypes:",
        "  - entity: instance",
        "    eventType: deployed",
        "    payloadTemplate: '{{ instance.name }}'",
        "destinationIds: [dest-1]",
        "",
      ].join("\n"),
    );
    await runCommand(Create, ["--agent", "--yes", "-f", file, "--destination", "dest-2"]);
    expect(variables.create).toEqual({
      input: {
        name: "From file",
        active: false,
        scopes: [{ effect: "INCLUDE", targetType: "CUSTOMER", targetId: "cust-1" }],
        eventTypes: [
          { entity: "instance", eventType: "deployed", payloadTemplate: "{{ instance.name }}" },
        ],
        destinationIds: ["dest-2"],
      },
    });
  });

  it("reports API setup warnings after saving", async () => {
    useCreate([{ code: "EMPTY_DESTINATION_GROUP", message: "Group Pager has no members" }]);
    await runCommand(Create, ["--agent", "--yes", "--name", "X"]);
    expect(writeCommandOutput).toHaveBeenCalledWith(
      "Warning: Group Pager has no members",
      "stderr",
    );
  });

  it("lets exclusion win when a target is both included and excluded", async () => {
    useCreate();
    await runCommand(Create, [
      "--agent",
      "--yes",
      "--name",
      "X",
      "--include",
      "customer:c1",
      "--include",
      "customer:c2",
      "--exclude",
      "customer:c1",
    ]);
    expect(variables.create).toMatchObject({
      input: {
        scopes: [
          { effect: "INCLUDE", targetType: "CUSTOMER", targetId: "c2" },
          { effect: "EXCLUDE", targetType: "CUSTOMER", targetId: "c1" },
        ],
      },
    });
  });

  it.each([
    [["--name", "X", "--include", "customer"], /must look like customer:<id>/],
    [["--name", "X", "--include", "team:t1"], /Scope target type "team" must be one of/],
    [["--name", "X", "--event", "failed"], /must look like execution.failed/],
    [["--name", "X", "--active", "--inactive"], /either --active or --inactive/],
    [["--description", "no name"], /^name: /],
  ])("rejects invalid input %j", async (flags, message) => {
    await expect(runCommand(Create, ["--agent", "--yes", ...flags])).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      message: expect.stringMatching(message),
    });
  });

  it("maps a disabled feature to FEATURE_NOT_ENABLED", async () => {
    server.use(
      api.mutation("createMonitoringSubscription", () =>
        HttpResponse.json({
          data: {
            createMonitoringSubscription: {
              monitoringSubscription: null,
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
    await expect(runCommand(Create, ["--agent", "--yes", "--name", "X"])).rejects.toMatchObject({
      code: "FEATURE_NOT_ENABLED",
      retryable: false,
    });
  });
});

describe("monitoring subscriptions update", () => {
  const useUpdate = () =>
    server.use(
      api.mutation("updateMonitoringSubscription", ({ variables: received }) => {
        capture("update", received);
        return mutationResult("updateMonitoringSubscription");
      }),
    );

  it("sends only the fields given", async () => {
    useUpdate();
    await runCommand(Update, ["--agent", "--yes", "sub-1", "--inactive"]);
    expect(variables.update).toEqual({ input: { id: "sub-1", active: false } });
  });

  it("replaces the whole configuration from the output of get", async () => {
    useUpdate();
    const file = await writeInput(
      "roundtrip.yml",
      [
        "id: sub-1",
        "name: Acme deployments",
        "active: true",
        "scopes:",
        "  - effect: INCLUDE",
        "    targetType: CUSTOMER",
        "    targetId: cust-1",
        "    targetName: Acme",
        "eventTypes:",
        "  - entity: instance",
        "    eventType: deployed",
        "destinationIds:",
        "  - dest-1",
        "destinations:",
        "  - id: dest-1",
        "    name: On-call",
        "warnings: []",
        "",
      ].join("\n"),
    );
    await runCommand(Update, ["--agent", "--yes", "sub-1", "-f", file]);
    expect(variables.update).toEqual({
      input: {
        id: "sub-1",
        name: "Acme deployments",
        active: true,
        description: "",
        scopes: [{ effect: "INCLUDE", targetType: "CUSTOMER", targetId: "cust-1" }],
        eventTypes: [{ entity: "instance", eventType: "deployed" }],
        destinationIds: ["dest-1"],
      },
    });
  });

  it("clears what the file leaves out, and refuses to without --yes", async () => {
    useUpdate();
    const file = await writeInput("sparse.yml", "name: Renamed\n");
    await expect(runCommand(Update, ["--agent", "sub-1", "-f", file])).rejects.toMatchObject({
      code: "CONFIRMATION_REQUIRED",
    });
    await runCommand(Update, ["--agent", "--yes", "sub-1", "-f", file]);
    expect(variables.update).toEqual({
      input: {
        id: "sub-1",
        name: "Renamed",
        description: "",
        scopes: [],
        eventTypes: [],
        destinationIds: [],
      },
    });
  });

  it("lets a flag override the file while still replacing everything else", async () => {
    useUpdate();
    const file = await writeInput("flag.yml", "name: From file\ndestinationIds:\n  - dest-1\n");
    await runCommand(Update, ["--agent", "--yes", "sub-1", "-f", file, "--name", "From flag"]);
    expect(variables.update).toEqual({
      input: {
        id: "sub-1",
        name: "From flag",
        description: "",
        scopes: [],
        eventTypes: [],
        destinationIds: ["dest-1"],
      },
    });
  });

  it("refuses a file that describes a different subscription", async () => {
    const file = await writeInput("other.yml", "id: sub-9\nname: Other\n");
    await expect(
      runCommand(Update, ["--agent", "--yes", "sub-1", "-f", file]),
    ).rejects.toMatchObject({ message: "The file describes subscription sub-9, not sub-1" });
  });

  it("requires at least one field", async () => {
    await expect(runCommand(Update, ["--agent", "--yes", "sub-1"])).rejects.toMatchObject({
      message: "Provide at least one field to update",
    });
  });
});

describe("monitoring subscriptions delete", () => {
  const deleted = (id: string) =>
    HttpResponse.json({
      data: { deleteMonitoringSubscription: { monitoringSubscription: { id }, errors: [] } },
    });

  it("deletes every ID given, once each", async () => {
    const requested: unknown[] = [];
    server.use(
      api.mutation("deleteMonitoringSubscription", ({ variables: received }) => {
        requested.push(received.id);
        return deleted(String(received.id));
      }),
    );
    await expect(
      runCommand(Delete, ["--agent", "--yes", "sub-1", "sub-2", "sub-1"]),
    ).resolves.toEqual({ deleted: ["sub-1", "sub-2"] });
    expect(requested).toEqual(["sub-1", "sub-2"]);
  });

  it("refuses to delete without --yes when it cannot ask", async () => {
    await expect(runCommand(Delete, ["--agent", "sub-1"])).rejects.toMatchObject({
      code: "CONFIRMATION_REQUIRED",
    });
  });

  it("does not report success when the API returns no record", async () => {
    server.use(
      api.mutation("deleteMonitoringSubscription", () =>
        HttpResponse.json({
          data: { deleteMonitoringSubscription: { monitoringSubscription: null, errors: [] } },
        }),
      ),
    );
    await expect(runCommand(Delete, ["--agent", "--yes", "sub-1"])).rejects.toMatchObject({
      code: "SUBSCRIPTION_DELETE_FAILED",
    });
  });

  it("stops at the first failure and says what was already deleted", async () => {
    server.use(
      api.mutation("deleteMonitoringSubscription", ({ variables: received }) =>
        received.id === "sub-1"
          ? deleted("sub-1")
          : HttpResponse.json({
              data: { deleteMonitoringSubscription: { monitoringSubscription: null, errors: [] } },
            }),
      ),
    );
    await expect(runCommand(Delete, ["--agent", "--yes", "sub-1", "sub-2"])).rejects.toMatchObject({
      code: "SUBSCRIPTION_DELETE_FAILED",
      message: expect.stringContaining("Deleted sub-1, then failed on sub-2"),
    });
  });
});
