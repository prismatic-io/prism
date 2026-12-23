import { HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TEST_PRISMATIC_URL } from "../../../vitest.setup.js";
import { writeCommandOutput } from "../../command.js";
import { runCommand } from "../../test-command.js";
import { encodeGlobalId } from "../../utils/monitoring/globalId.js";
import DestinationDeliveries from "./destinations/deliveries.js";
import SubscriptionDeliveries from "./subscriptions/deliveries.js";

vi.mock(import("../../command.js"), async (importOriginal) => ({
  ...(await importOriginal()),
  writeCommandOutput: vi.fn(),
}));

const NOW = new Date("2026-12-18T12:00:00.000Z");
const api = graphql.link(`${TEST_PRISMATIC_URL}/api`);
const server = setupServer();
const requests: Array<Record<string, unknown>> = [];
const eventRequests: Array<Record<string, unknown>> = [];

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: NOW }));
afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
  requests.length = 0;
  eventRequests.length = 0;
});
afterAll(() => server.close());

const SUBSCRIPTION_ID = encodeGlobalId("MonitoringSubscription", "sub-uuid");
const DESTINATION_ID = encodeGlobalId("MonitoringDestination", "dest-uuid");

const deliveryEvent = (overrides: Record<string, unknown> = {}) => ({
  __typename: "WebhookDeliveryEvent",
  id: "evt-1",
  timestamp: "2026-12-18T11:00:00Z",
  eventType: "instance.deployed",
  destinationId: encodeGlobalId("WebhookEndpoint", "dest-uuid"),
  subscriptionId: "sub-uuid",
  succeeded: false,
  statusCode: 500,
  failureReason: null,
  attemptCount: 5,
  ...overrides,
});

const useEvents = (
  nodes: unknown[],
  pageInfo = { hasNextPage: false, endCursor: null as string | null },
) =>
  server.use(
    api.query("listMonitoringDeliveryEvents", ({ variables }) => {
      eventRequests.push(variables);
      return HttpResponse.json({ data: { events: { nodes, pageInfo } } });
    }),
  );

const summary = (overrides: Record<string, unknown> = {}) => ({
  successCount: 8,
  failureCount: 2,
  statusCounts: [
    { statusCode: 200, succeeded: true, failureReason: null, count: 8 },
    { statusCode: null, succeeded: false, failureReason: "TIMEOUT", count: 2 },
  ],
  lastFailure: {
    timestamp: "2026-12-18T11:00:00Z",
    statusCode: null,
    failureReason: "TIMEOUT",
    destination: { id: "dest-1", name: "On-call" },
  },
  ...overrides,
});

const expectedSummary = {
  successCount: 8,
  failureCount: 2,
  statusCounts: [
    { statusCode: 200, succeeded: true, count: 8 },
    { succeeded: false, failureReason: "TIMEOUT", count: 2 },
  ],
  lastFailure: {
    timestamp: "2026-12-18T11:00:00Z",
    failureReason: "TIMEOUT",
    destination: { id: "dest-1", name: "On-call" },
  },
};

describe("monitoring subscriptions deliveries", () => {
  const useMetrics = (pages: Array<{ nodes: unknown[]; hasNextPage: boolean }>) =>
    server.use(
      api.query("getMonitoringSubscriptionDeliveries", ({ variables }) => {
        requests.push(variables);
        const page = pages[variables.after ? 1 : 0];
        return HttpResponse.json({
          data: {
            monitoringSubscriptionDeliveryMetrics: {
              summary: summary(),
              destinations: {
                nodes: page.nodes,
                pageInfo: {
                  hasNextPage: page.hasNextPage,
                  endCursor: page.hasNextPage ? "c1" : null,
                },
              },
            },
          },
        });
      }),
    );

  const node = (id: string) => ({
    destination: { id, name: id },
    summary: summary({ lastFailure: null }),
  });

  it("defaults to the 14-day retention window, clamped just inside it, and drops null fields", async () => {
    useMetrics([{ nodes: [node("dest-1")], hasNextPage: false }]);
    useEvents([]);
    const result = await runCommand(SubscriptionDeliveries, ["--agent", SUBSCRIPTION_ID]);
    expect(requests).toEqual([
      {
        id: SUBSCRIPTION_ID,
        since: "2026-12-04T12:05:00.000Z",
        until: "2026-12-18T12:00:00.000Z",
        after: null,
      },
    ]);
    expect(result).toEqual({
      id: SUBSCRIPTION_ID,
      since: "2026-12-04T12:05:00.000Z",
      until: "2026-12-18T12:00:00.000Z",
      ...expectedSummary,
      destinations: [
        {
          destination: { id: "dest-1", name: "dest-1" },
          successCount: 8,
          failureCount: 2,
          statusCounts: expectedSummary.statusCounts,
        },
      ],
      items: [],
      pageInfo: { hasNextPage: false, endCursor: null },
    });
  });

  it("collects every page of the per-destination breakdown", async () => {
    useMetrics([
      { nodes: [node("dest-1")], hasNextPage: true },
      { nodes: [node("dest-2")], hasNextPage: false },
    ]);
    useEvents([]);
    const result = await runCommand(SubscriptionDeliveries, [
      "--agent",
      SUBSCRIPTION_ID,
      "--since",
      "1d",
    ]);
    expect(requests.map(({ after }) => after)).toEqual([null, "c1"]);
    expect(result).toMatchObject({
      since: "2026-12-17T12:00:00.000Z",
      destinations: [{ destination: { id: "dest-1" } }, { destination: { id: "dest-2" } }],
    });
  });

  it("lists deliveries for the subscription, newest first, with the destination's own ID", async () => {
    useMetrics([{ nodes: [], hasNextPage: false }]);
    useEvents([deliveryEvent()], { hasNextPage: true, endCursor: "next" });
    const result = await runCommand(SubscriptionDeliveries, ["--agent", SUBSCRIPTION_ID]);
    expect(eventRequests).toEqual([
      expect.objectContaining({
        filterGroups: [
          {
            operator: "AND",
            filters: [{ keyPath: "subscriptionId", operator: "EQ", value: "sub-uuid" }],
          },
        ],
        orderBy: { field: "TIMESTAMP", direction: "DESC" },
      }),
    ]);
    expect(result).toMatchObject({
      items: [
        {
          timestamp: "2026-12-18T11:00:00Z",
          eventType: "instance.deployed",
          destination: DESTINATION_ID,
          status: "failed",
          statusCode: 500,
          attempts: 5,
        },
      ],
      pageInfo: { hasNextPage: true, endCursor: "next" },
    });
  });

  it("filters by destination and status", async () => {
    useMetrics([{ nodes: [], hasNextPage: false }]);
    useEvents([]);
    await runCommand(SubscriptionDeliveries, [
      "--agent",
      SUBSCRIPTION_ID,
      "--destination",
      DESTINATION_ID,
      "--status",
      "succeeded",
    ]);
    expect(eventRequests[0]?.filterGroups).toEqual([
      {
        operator: "AND",
        filters: [
          { keyPath: "subscriptionId", operator: "EQ", value: "sub-uuid" },
          { keyPath: "destinationId", operator: "EQ", value: DESTINATION_ID },
          { keyPath: "succeeded", operator: "EQ", value: true },
        ],
      },
    ]);
  });

  it("rejects a window older than the API retains", async () => {
    await expect(
      runCommand(SubscriptionDeliveries, ["--agent", SUBSCRIPTION_ID, "--since", "30d"]),
    ).rejects.toMatchObject({ code: "TIME_WINDOW_TOO_OLD" });
  });

  it("fails with NOT_FOUND for an unknown subscription", async () => {
    server.use(
      api.query("getMonitoringSubscriptionDeliveries", () =>
        HttpResponse.json({ data: { monitoringSubscriptionDeliveryMetrics: null } }),
      ),
    );
    await expect(runCommand(SubscriptionDeliveries, ["--agent", "missing"])).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("monitoring destinations deliveries", () => {
  const useDestination = (metrics: unknown) =>
    server.use(
      api.query("getMonitoringDestination", () =>
        HttpResponse.json({
          data: {
            monitoringDestination: {
              id: DESTINATION_ID,
              name: "On-call",
              type: "WEBHOOK_ENDPOINT",
              config: null,
              members: [],
              groups: [],
            },
          },
        }),
      ),
      api.query("getMonitoringDestinationDeliveries", ({ variables }) => {
        requests.push(variables);
        return HttpResponse.json({ data: { monitoringDestinationDeliveryMetrics: metrics } });
      }),
    );

  it("returns the summary and deliveries for the requested window", async () => {
    useDestination({
      summary: summary({
        lastFailure: {
          timestamp: "2026-12-18T11:00:00Z",
          statusCode: 500,
          failureReason: null,
          subscription: { id: "sub-1", name: "Acme" },
        },
      }),
    });
    useEvents([deliveryEvent()]);
    const result = await runCommand(DestinationDeliveries, [
      "--agent",
      DESTINATION_ID,
      "--since",
      "6h",
      "--until",
      "1h",
    ]);
    expect(requests).toEqual([
      {
        id: DESTINATION_ID,
        since: "2026-12-18T06:00:00.000Z",
        until: "2026-12-18T11:00:00.000Z",
      },
    ]);
    expect(eventRequests[0]?.filterGroups).toEqual([
      {
        operator: "AND",
        filters: [{ keyPath: "destinationId", operator: "EQ", value: DESTINATION_ID }],
      },
    ]);
    expect(result).toMatchObject({
      id: DESTINATION_ID,
      successCount: 8,
      lastFailure: { statusCode: 500, subscription: { id: "sub-1", name: "Acme" } },
      items: [{ destination: DESTINATION_ID, status: "failed", statusCode: 500 }],
    });
  });

  it("still lists deliveries, with a warning, when the API has no summary for the destination", async () => {
    useDestination(null);
    useEvents([deliveryEvent()]);
    const result = await runCommand(DestinationDeliveries, ["--agent", DESTINATION_ID]);
    expect(result).toMatchObject({ items: [{ status: "failed" }] });
    expect(result).not.toHaveProperty("successCount");
    expect(writeCommandOutput).toHaveBeenCalledWith(
      expect.stringContaining("no delivery summary for this destination"),
      "stderr",
    );
  });

  it("fails with NOT_FOUND for an unknown destination", async () => {
    server.use(
      api.query("getMonitoringDestination", () =>
        HttpResponse.json({ data: { monitoringDestination: null } }),
      ),
    );
    await expect(runCommand(DestinationDeliveries, ["--agent", "missing"])).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
