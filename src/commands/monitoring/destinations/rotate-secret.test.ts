import { HttpResponse } from "msw";
import { graphql } from "msw/graphql";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { TEST_PRISMATIC_URL } from "../../../../vitest.setup.js";
import { runCommand } from "../../../test-command.js";
import RotateSecret from "./rotate-secret.js";

const api = graphql.link(`${TEST_PRISMATIC_URL}/api`);
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("monitoring destinations rotate-secret", () => {
  it("generates a secret, stores it, and returns it", async () => {
    let updated: unknown;
    server.use(
      api.mutation("generateMonitoringSigningSecret", () =>
        HttpResponse.json({
          data: { generateMonitoringSigningSecret: { secret: "whsec_new", errors: [] } },
        }),
      ),
      api.mutation("updateMonitoringDestination", ({ variables: received }) => {
        updated = received;
        return HttpResponse.json({
          data: {
            updateMonitoringDestination: { monitoringDestination: { id: "dest-1" }, errors: [] },
          },
        });
      }),
    );
    await expect(runCommand(RotateSecret, ["--agent", "--yes", "dest-1"])).resolves.toEqual({
      destinationId: "dest-1",
      secret: "whsec_new",
    });
    expect(updated).toEqual({
      id: "dest-1",
      config: { webhook: { secret: "whsec_new" } },
    });
  });
});
