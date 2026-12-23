import { HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { TEST_PRISMATIC_URL } from "../../../../vitest.setup.js";
import { runCommand } from "../../../test-command.js";
import Get from "./get.js";
import List from "./list.js";

const api = graphql.link(`${TEST_PRISMATIC_URL}/api`);
const server = setupServer(
  api.query("listMonitoringEventTypes", () =>
    HttpResponse.json({
      data: {
        webhookEventTypes: [
          { id: "instance.deployed", name: "Instance Deployed" },
          { id: "log_stream.updated", name: "Log Stream Updated" },
        ],
      },
    }),
  ),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("monitoring event-types list", () => {
  it("lists every event type with its entity and event type split out", async () => {
    await expect(runCommand(List, ["--agent"])).resolves.toEqual({
      items: [
        {
          id: "instance.deployed",
          name: "Instance Deployed",
          entity: "instance",
          eventType: "deployed",
        },
        {
          id: "log_stream.updated",
          name: "Log Stream Updated",
          entity: "log_stream",
          eventType: "updated",
        },
      ],
    });
  });

  it("filters by entity", async () => {
    await expect(runCommand(List, ["--agent", "--entity", "log_stream"])).resolves.toMatchObject({
      items: [{ id: "log_stream.updated" }],
    });
  });
});

describe("monitoring event-types get", () => {
  it("returns one event type by id", async () => {
    await expect(runCommand(Get, ["--agent", "instance.deployed"])).resolves.toEqual({
      id: "instance.deployed",
      name: "Instance Deployed",
      entity: "instance",
      eventType: "deployed",
    });
  });

  it("fails with NOT_FOUND for an unknown id", async () => {
    await expect(runCommand(Get, ["--agent", "instance.exploded"])).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Event type instance.exploded not found",
    });
  });
});
