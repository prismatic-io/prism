import { setTimeout as sleep } from "node:timers/promises";
import { HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getStderr, getStdout, TEST_PRISMATIC_URL } from "../../../vitest.setup.js";
import { serve } from "../../cli.js";
import { runCommand } from "../../test-command.js";
import InstancesCommand from "./instances.js";
import SummaryCommand from "./summary.js";
import TimelineCommand from "./timeline.js";

vi.mock(import("node:timers/promises"), async (original) => ({
  ...(await original()),
  setTimeout: vi.fn(() => Promise.resolve()) as never,
}));

const measures = (mbSecs: number, executions = 10) => ({
  executionCount: String(executions),
  usageExecutionCount: String(executions - 1),
  failedExecutionCount: "2",
  usageFailedExecutionCount: "1",
  stepCount: String(executions * 5),
  usageStepCount: String(executions * 4),
  spendMbSecs: String(mbSecs),
  usageSpendMbSecs: String(mbSecs / 2),
});

const cursor = (offset: number) => Buffer.from(`arrayconnection:${offset}`).toString("base64");

const row = (index: number, deleted = false) => ({
  instanceId: `instance-${index}`,
  instanceName: `Instance ${index}`,
  instanceIsDeleted: deleted,
  customerId: "customer-1",
  customerName: "Acme",
  customerIsDeleted: false,
  integrationId: "integration-1",
  integrationName: "Sync",
  integrationIsDeleted: false,
  instanceType: "INTEGRATION",
  shareOfSpend: 0.12345,
  measures: measures(2048),
});

type Request = { operation: string; query: string; variables: Record<string, unknown> };
const requests: Request[] = [];
const rateLimited = () =>
  HttpResponse.json(
    {
      detail:
        "Exceeded maximum allowed throughput of 10 requests/second. Please throttle your requests.",
    },
    { status: 429 },
  );
let pages: Array<{
  nodes: unknown[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}>;

const api = graphql.link(`${TEST_PRISMATIC_URL}/api`);
const server = setupServer(
  api.query("usageSummary", ({ query, variables }) => {
    requests.push({ operation: "usageSummary", query, variables });
    return HttpResponse.json({
      data: {
        usageMetrics: {
          interval: "DAILY",
          timestampGte: "2026-12-13T00:00:00+00:00",
          timestampLte: "2026-12-26T23:59:59.999999+00:00",
          totals: measures(1024 * 25),
          ...(variables.filtered ? { unfilteredTotals: measures(1024 * 100, 40) } : {}),
        },
      },
    });
  }),
  api.query("usageTimeline", ({ query, variables }) => {
    requests.push({ operation: "usageTimeline", query, variables });
    return HttpResponse.json({
      data: {
        usageMetrics: {
          intervals: ["2026-12-24", "2026-12-25", "2026-12-26"].map((day, index) => ({
            timestamp: `${day}T00:00:00+00:00`,
            measures: measures(1024 * index),
          })),
        },
      },
    });
  }),
  api.query("usageInstances", ({ query, variables }) => {
    requests.push({ operation: "usageInstances", query, variables });
    const page = pages.shift();
    if (!page) throw new Error("No more pages");
    return HttpResponse.json({ data: { usageMetrics: { byInstance: page } } });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  requests.length = 0;
  vi.mocked(sleep).mockClear();
  server.resetHandlers();
});
afterAll(() => server.close());

async function invoke(argv: string[]) {
  let output = "";
  const previousExit = process.exitCode;
  const stdout = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    output += String(chunk);
    return true;
  });
  try {
    process.exitCode = undefined;
    await serve([...argv, "--agent", "--json", "--full-output"]);
    return JSON.parse(output);
  } finally {
    stdout.mockRestore();
    process.exitCode = previousExit;
  }
}

describe("usage:summary", () => {
  it("sends the UTC days of the period and returns the interval and range that the API gives", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-26T23:30:00.000Z"));
    const result = await runCommand(SummaryCommand, [
      "--agent",
      "--period",
      "last-14-days",
    ]).finally(() => vi.useRealTimers());
    expect(result).toEqual({
      period: "last-14-days",
      interval: "DAILY",
      startDate: "2026-12-13",
      endDate: "2026-12-26",
      computeGbSecs: 25,
      usageComputeGbSecs: 12.5,
      executions: 10,
      usageExecutions: 9,
      failedExecutions: 2,
      steps: 50,
    });
    expect(requests).toHaveLength(1);
    expect(requests[0].variables).toMatchObject({
      timestampGte: "2026-12-13T00:00:00.000Z",
      timestampLte: "2026-12-26T23:59:59.999Z",
      filtered: false,
    });
    expect(requests[0].query).not.toMatch(/intervals|byInstance/);
  });

  it("adds the unfiltered totals and the share of compute with filters", async () => {
    const result = await runCommand(SummaryCommand, [
      "--agent",
      "--customer",
      "customer-1",
      "--customer",
      "customer-2",
      "--integration",
      "integration-1",
      "--workflow",
      "workflow-1",
    ]);
    expect(result).toMatchObject({
      computeGbSecs: 25,
      unfilteredComputeGbSecs: 100,
      unfilteredExecutions: 40,
      shareOfCompute: 25,
    });
    expect(requests[0].variables).toMatchObject({
      customers: ["customer-1", "customer-2"],
      integrations: ["integration-1"],
      workflows: ["workflow-1"],
      instances: null,
      filtered: true,
    });
  });

  it("sends no filter lists without filters", async () => {
    await runCommand(SummaryCommand, ["--agent"]);
    expect(requests[0].variables).toMatchObject({
      customers: null,
      integrations: null,
      workflows: null,
      instances: null,
      instanceType: null,
      filtered: false,
    });
  });

  it("filters by instance type and keeps the unfiltered totals", async () => {
    const result = await runCommand(SummaryCommand, ["--agent", "--type", "workflow"]);
    expect(result).toMatchObject({ unfilteredComputeGbSecs: 100, shareOfCompute: 25 });
    expect(requests[0].variables).toMatchObject({ instanceType: "WORKFLOW", filtered: true });
  });

  it("refuses an unknown instance type before calling the API", async () => {
    await expect(runCommand(SummaryCommand, ["--agent", "--type", "flow"])).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    expect(requests).toHaveLength(0);
  });

  it("refuses 101 IDs of one filter before calling the API", async () => {
    const argv = Array.from({ length: 101 }, (_, index) => [
      "--customer",
      `customer-${index}`,
    ]).flat();
    await expect(runCommand(SummaryCommand, ["--agent", ...argv])).rejects.toMatchObject({
      code: "INVALID_USAGE_FILTER",
    });
    expect(requests).toHaveLength(0);
  });
});

describe("usage:timeline", () => {
  it("prints one CSV line per interval, with the UTC day it starts", async () => {
    await runCommand(TimelineCommand, ["--period", "last-7-days", "--csv"]);
    expect(getStdout().trim().split("\n")).toEqual([
      "Interval Start,Compute (GB-sec),Executions,Failed,Steps",
      "2026-12-24,0,10,2,50",
      "2026-12-25,1,10,2,50",
      "2026-12-26,2,10,2,50",
    ]);
    expect(requests[0].query).not.toMatch(/totals|byInstance/);
  });
});

describe("usage:instances", () => {
  it("returns one page with a next-page command that repeats the period and every filter ID", async () => {
    pages = [{ nodes: [row(0)], pageInfo: { hasNextPage: true, endCursor: cursor(0) } }];
    const result = await invoke([
      "usage:instances",
      "--period",
      "last-7-days",
      "--customer",
      "customer-1",
      "--customer",
      "customer-2",
      "--workflow",
      "workflow-1",
      "--workflow",
      "workflow-2",
      "--instance",
      "instance-0",
      "--type",
      "workflow",
      "--first",
      "1",
    ]);
    expect(result.data).toMatchObject({
      items: [{ instanceName: "Instance 0", share: 12.35, computeGbSecs: 2 }],
      pageInfo: { hasNextPage: true, endCursor: cursor(0) },
    });
    expect(result.meta.cta.commands[0].command).toBe(
      `prism usage instances --customer customer-1 --customer customer-2 --workflow workflow-1 --workflow workflow-2 --instance instance-0 --period last-7-days --type workflow --after ${cursor(0)} --first 1`,
    );
    expect(requests.map(({ variables }) => variables)).toEqual([
      expect.objectContaining({
        timestampGte: expect.stringMatching(/T00:00:00\.000Z$/),
        timestampLte: expect.stringMatching(/T23:59:59\.999Z$/),
        customers: ["customer-1", "customer-2"],
        workflows: ["workflow-1", "workflow-2"],
        instances: ["instance-0"],
        instanceType: "WORKFLOW",
        first: 1,
        after: null,
      }),
    ]);
    expect(requests[0].query).not.toMatch(/totals|intervals/);
  });

  it("resumes after --after", async () => {
    pages = [{ nodes: [row(1)], pageInfo: { hasNextPage: false, endCursor: cursor(1) } }];
    const result = await invoke(["usage:instances", "--after", cursor(0)]);
    expect(result.meta?.cta).toBeUndefined();
    expect(requests[0].variables).toMatchObject({ after: cursor(0), first: null });
  });

  it("follows endCursor with pages of 100 until the last page with --all", async () => {
    pages = [
      { nodes: [row(0)], pageInfo: { hasNextPage: true, endCursor: cursor(99) } },
      { nodes: [row(1)], pageInfo: { hasNextPage: true, endCursor: cursor(199) } },
      { nodes: [row(2)], pageInfo: { hasNextPage: false, endCursor: cursor(299) } },
    ];
    const result = await invoke(["usage:instances", "--all"]);
    expect(result.data.items.map(({ instanceId }: { instanceId: string }) => instanceId)).toEqual([
      "instance-0",
      "instance-1",
      "instance-2",
    ]);
    expect(result.meta?.cta).toBeUndefined();
    expect(requests.map(({ variables }) => [variables.first, variables.after])).toEqual([
      [100, null],
      [100, cursor(99)],
      [100, cursor(199)],
    ]);
  });

  it("stops --all at the API's offset limit with a warning", async () => {
    pages = [{ nodes: [row(0)], pageInfo: { hasNextPage: true, endCursor: cursor(100_099) } }];
    const result = await invoke(["usage:instances", "--all", "--after", cursor(99_999)]);
    expect(requests).toHaveLength(1);
    expect(result.data.warnings).toEqual([expect.stringContaining("Stopped at 100,000 instances")]);
    expect(result.meta?.cta).toBeUndefined();
  });

  it("waits for the next second when --all reaches the API's request limit", async () => {
    let limited = true;
    server.use(
      api.query("usageInstances", ({ query, variables }) => {
        requests.push({ operation: "usageInstances", query, variables });
        if (limited) {
          limited = false;
          return rateLimited();
        }
        return HttpResponse.json({
          data: {
            usageMetrics: {
              byInstance: { nodes: [row(0)], pageInfo: { hasNextPage: false, endCursor: null } },
            },
          },
        });
      }),
    );
    const result = await invoke(["usage:instances", "--all"]);
    expect(result.data.items).toHaveLength(1);
    expect(requests).toHaveLength(2);
    const [[delay]] = vi.mocked(sleep).mock.calls;
    expect(Number(delay)).toBeGreaterThan(0);
    expect(Number(delay)).toBeLessThanOrEqual(1_100);
  });

  it("fails at once, as retryable, on the request limit without --all", async () => {
    server.use(
      api.query("usageInstances", ({ query, variables }) => {
        requests.push({ operation: "usageInstances", query, variables });
        return rateLimited();
      }),
    );
    await expect(runCommand(InstancesCommand, ["--agent"])).rejects.toMatchObject({
      code: "USAGE_INSTANCES_FAILED",
      retryable: true,
    });
    expect(requests).toHaveLength(1);
  });

  it("marks deleted records in the human table and keeps the flag in agent output", async () => {
    pages = [{ nodes: [row(0, true)], pageInfo: { hasNextPage: true, endCursor: cursor(0) } }];
    await runCommand(InstancesCommand, [
      "--period",
      "last-7-days",
      "--customer",
      "customer-1",
      "--customer",
      "customer-2",
    ]);
    expect(getStdout()).toContain("Instance 0 (deleted)");
    expect(getStderr()).toContain(
      `Next page: prism usage:instances --period last-7-days --customer customer-1 --customer customer-2 --after ${cursor(0)}`,
    );

    pages = [{ nodes: [row(0, true)], pageInfo: { hasNextPage: false, endCursor: cursor(0) } }];
    const result = await runCommand(InstancesCommand, ["--agent"]);
    expect(result).toMatchObject({
      items: [{ instanceName: "Instance 0", instanceIsDeleted: true }],
    });
  });

  it("refuses more than 100 rows per page before calling the API", async () => {
    await expect(runCommand(InstancesCommand, ["--agent", "--first", "101"])).rejects.toMatchObject(
      { code: "VALIDATION_ERROR" },
    );
    expect(requests).toHaveLength(0);
  });
});
