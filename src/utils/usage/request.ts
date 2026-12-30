import { setTimeout as sleep } from "node:timers/promises";
import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import { Errors } from "incur";
import { ClientError, gqlRequest } from "../../graphql.js";

const MISSING_API = /Cannot query field "usageMetrics"/;
const RATE_LIMIT_WAITS = 2;

export type UsageRequestOptions = {
  /** Wait for the next second when the API's request limit is reached. */
  waitForRateLimit?: boolean;
};

const messages = (error: unknown): string[] =>
  error instanceof ClientError
    ? (error.response.errors ?? []).map(({ message }) => message)
    : error instanceof Error
      ? [error.message]
      : [];

// The API allows 10 requests a second for each user, counted per clock second, and answers
// HTTP 429 above that. A tenth of a second of margin covers clock skew.
const isRateLimited = (error: unknown) =>
  error instanceof ClientError && error.response.status === 429;
const nextSecondMs = (now = Date.now()) => 1_000 - (now % 1_000) + 100;

export async function usageRequest<T, V extends Record<string, unknown>>(
  document: TypedDocumentNode<T, V>,
  variables: V,
  options: UsageRequestOptions = {},
): Promise<T> {
  let rateLimitWaits = 0;
  while (true) {
    try {
      return await gqlRequest({ document, variables });
    } catch (error) {
      if (messages(error).some((message) => MISSING_API.test(message)))
        throw new Errors.IncurError({
          code: "USAGE_API_UNAVAILABLE",
          exitCode: 1,
          retryable: false,
          message: "This stack does not have the usage API.",
        });
      if (options.waitForRateLimit && rateLimitWaits < RATE_LIMIT_WAITS && isRateLimited(error)) {
        rateLimitWaits += 1;
        await sleep(nextSecondMs());
        continue;
      }
      throw error;
    }
  }
}
