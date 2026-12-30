import { setTimeout as sleep } from "node:timers/promises";
import { HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { TEST_PRISMATIC_URL } from "../../../vitest.setup.js";
import SummaryCommand from "../../commands/usage/summary.js";
import { UsageSummaryDocument as USAGE_SUMMARY } from "../../graphql/usage/usageSummary.generated.js";
import { runCommand } from "../../test-command.js";
import { usageRequest } from "./request.js";

vi.mock(import("node:timers/promises"), async (original) => ({
  ...(await original()),
  setTimeout: vi.fn(() => Promise.resolve()) as never,
}));

const zero = {
  executionCount: "0",
  usageExecutionCount: "0",
  failedExecutionCount: "0",
  usageFailedExecutionCount: "0",
  stepCount: "0",
  usageStepCount: "0",
  spendMbSecs: "0",
  usageSpendMbSecs: "0",
};
const usage = {
  usageMetrics: {
    interval: "DAILY",
    timestampGte: "2026-12-01T00:00:00+00:00",
    timestampLte: "2026-12-26T23:59:59.999999+00:00",
    totals: zero,
  },
};
const failure = (message: string) => HttpResponse.json({ data: null, errors: [{ message }] });
const rateLimited = () =>
  HttpResponse.json(
    {
      detail:
        "Exceeded maximum allowed throughput of 10 requests/second. Please throttle your requests.",
    },
    { status: 429 },
  );
const variables = {
  timestampGte: "2026-12-01T00:00:00.000Z",
  timestampLte: "2026-12-26T23:59:59.999Z",
  filtered: false,
};

let responses: Array<() => Response>;
let calls = 0;
const api = graphql.link(`${TEST_PRISMATIC_URL}/api`);
const server = setupServer(
  api.query("usageSummary", () => {
    calls += 1;
    return (responses.shift() ?? (() => HttpResponse.json({ data: usage })))();
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  calls = 0;
  vi.mocked(sleep).mockClear();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("usage requests", () => {
  it("waits for the next second after the request limit, two times in a row at most", async () => {
    responses = [rateLimited, rateLimited];
    await expect(
      usageRequest(USAGE_SUMMARY, variables, { waitForRateLimit: true }),
    ).resolves.toMatchObject({ usageMetrics: { interval: "DAILY" } });
    expect(calls).toBe(3);
    for (const [delay] of vi.mocked(sleep).mock.calls) {
      expect(Number(delay)).toBeGreaterThan(0);
      expect(Number(delay)).toBeLessThanOrEqual(1_100);
    }

    responses = [rateLimited, rateLimited, rateLimited];
    await expect(
      usageRequest(USAGE_SUMMARY, variables, { waitForRateLimit: true }),
    ).rejects.toMatchObject({ response: { status: 429 } });
    expect(calls).toBe(6);
  });

  it("does not wait for the request limit of a single request", async () => {
    responses = [rateLimited];
    await expect(runCommand(SummaryCommand, ["--agent"])).rejects.toMatchObject({
      code: "USAGE_SUMMARY_FAILED",
      retryable: true,
    });
    expect(calls).toBe(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("does not retry other errors", async () => {
    responses = [() => failure("You do not have permission to view usage.")];
    await expect(runCommand(SummaryCommand, ["--agent"])).rejects.toMatchObject({
      code: "USAGE_SUMMARY_FAILED",
      message: "You do not have permission to view usage.",
      retryable: false,
    });
    expect(calls).toBe(1);
  });

  it("reports a stack without the usage API", async () => {
    responses = [
      () =>
        HttpResponse.json(
          { errors: [{ message: 'Cannot query field "usageMetrics" on type "Query".' }] },
          { status: 400 },
        ),
    ];
    await expect(runCommand(SummaryCommand, ["--agent"])).rejects.toMatchObject({
      code: "USAGE_API_UNAVAILABLE",
      message: "This stack does not have the usage API.",
    });
  });
});
