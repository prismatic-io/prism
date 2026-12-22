import { HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { TEST_PRISMATIC_URL } from "../../../../vitest.setup.js";
import { runCommand } from "../../../test-command.js";
import List from "./list.js";

const api = graphql.link(`${TEST_PRISMATIC_URL}/api`);
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("monitoring destinations list", () => {
  it("passes search and paging through and exposes the url", async () => {
    let received: unknown;
    server.use(
      api.query("listMonitoringDestinations", ({ variables }) => {
        received = variables;
        return HttpResponse.json({
          data: {
            monitoringDestinations: {
              nodes: [
                {
                  id: "dest-1",
                  name: "On-call",
                  type: "WEBHOOK_ENDPOINT",
                  config: { url: "https://example.com/hook" },
                },
              ],
              pageInfo: { hasNextPage: true, endCursor: "c1" },
            },
          },
        });
      }),
    );
    const result = await runCommand(List, ["--agent", "--search", "call", "--first", "5"]);
    expect(received).toEqual({ after: null, first: 5, search: "call" });
    expect(result).toMatchObject({
      items: [
        {
          id: "dest-1",
          name: "On-call",
          type: "WEBHOOK_ENDPOINT",
          url: "https://example.com/hook",
        },
      ],
      pageInfo: { hasNextPage: true, endCursor: "c1" },
    });
  });
});
