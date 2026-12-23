import { HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { TEST_PRISMATIC_URL } from "../../../../vitest.setup.js";
import { runCommand } from "../../../test-command.js";
import Subscriptions from "./subscriptions.js";
import Test from "./test.js";

const api = graphql.link(`${TEST_PRISMATIC_URL}/api`);
const server = setupServer();
const requests: Array<Record<string, unknown>> = [];

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  requests.length = 0;
});
afterAll(() => server.close());

describe("monitoring destinations subscriptions", () => {
  it("lists the subscriptions that deliver to the destination, one page for agents", async () => {
    server.use(
      api.query("listMonitoringDestinationSubscriptions", ({ variables }) => {
        requests.push(variables);
        return HttpResponse.json({
          data: {
            monitoringSubscriptions: {
              nodes: [{ id: "sub-1", name: "Acme deployments", active: true }],
              pageInfo: { hasNextPage: true, endCursor: "c1" },
            },
          },
        });
      }),
    );
    await expect(runCommand(Subscriptions, ["--agent", "dest-1", "--first", "1"])).resolves.toEqual(
      {
        items: [{ id: "sub-1", name: "Acme deployments", active: true }],
        pageInfo: { hasNextPage: true, endCursor: "c1" },
      },
    );
    expect(requests).toEqual([{ destination: "dest-1", after: null, first: 1 }]);
  });
});

describe("monitoring destinations subscriptions --add / --remove", () => {
  const useLinks = () =>
    server.use(
      ...(["add", "remove"] as const).map((verb) => {
        const field = `${verb}MonitoringDestinationSubscriptions`;
        return api.mutation(field, ({ variables }) => {
          requests.push({ verb, ...variables });
          return HttpResponse.json({
            data: { [field]: { monitoringDestination: { id: "dest-1" }, errors: [] } },
          });
        });
      }),
      api.query("listMonitoringDestinationSubscriptions", () =>
        HttpResponse.json({
          data: {
            monitoringSubscriptions: {
              nodes: [{ id: "sub-2", name: "Kept", active: true }],
              pageInfo: { hasNextPage: false, endCursor: null },
            },
          },
        }),
      ),
    );

  it("links and unlinks, then lists the result", async () => {
    useLinks();
    await expect(
      runCommand(Subscriptions, [
        "--agent",
        "--yes",
        "dest-1",
        "--add",
        "sub-2",
        "--add",
        "sub-3",
        "--remove",
        "sub-1",
      ]),
    ).resolves.toMatchObject({
      items: [{ id: "sub-2" }],
      added: ["sub-2", "sub-3"],
      removed: ["sub-1"],
    });
    expect(requests).toEqual([
      { verb: "add", id: "dest-1", subscriptionIds: ["sub-2", "sub-3"] },
      { verb: "remove", id: "dest-1", subscriptionIds: ["sub-1"] },
    ]);
  });

  it("refuses to change links without --yes when it cannot ask", async () => {
    await expect(
      runCommand(Subscriptions, ["--agent", "dest-1", "--add", "sub-2"]),
    ).rejects.toMatchObject({ code: "CONFIRMATION_REQUIRED" });
  });

  it("rejects a subscription that is both added and removed", async () => {
    await expect(
      runCommand(Subscriptions, ["--agent", "--yes", "dest-1", "--add", "s", "--remove", "s"]),
    ).rejects.toMatchObject({ message: "A subscription cannot be both added and removed" });
  });
});

describe("monitoring destinations test", () => {
  const respond = (result: unknown) =>
    server.use(
      api.mutation("testMonitoringDestination", ({ variables }) => {
        requests.push(variables);
        return HttpResponse.json({ data: { testMonitoringDestination: { result, errors: [] } } });
      }),
    );

  it("queues a test event and returns its id", async () => {
    respond({ queued: true, destinationEventId: "evt-1" });
    await expect(runCommand(Test, ["--agent", "--yes", "dest-1"])).resolves.toEqual({
      destinationId: "dest-1",
      queued: true,
      destinationEventId: "evt-1",
    });
    expect(requests).toEqual([{ id: "dest-1" }]);
  });

  it("reports a retryable failure when the queue does not accept the event", async () => {
    respond({ queued: false, destinationEventId: null });
    await expect(runCommand(Test, ["--agent", "--yes", "dest-1"])).rejects.toMatchObject({
      code: "DESTINATION_TEST_FAILED",
      retryable: true,
    });
  });

  it("surfaces the API's rejection of a non-webhook destination", async () => {
    server.use(
      api.mutation("testMonitoringDestination", () =>
        HttpResponse.json({
          data: {
            testMonitoringDestination: {
              result: null,
              errors: [
                { field: "__all__", messages: ["Test events require a webhook destination."] },
              ],
            },
          },
        }),
      ),
    );
    await expect(runCommand(Test, ["--agent", "--yes", "dest-1"])).rejects.toMatchObject({
      code: "DESTINATION_TEST_FAILED",
      message: "Test events require a webhook destination.",
    });
  });
});
