import { Errors } from "incur";
import { describe, expect, it } from "vitest";
import { FEATURE_NOT_ENABLED, withFeatureFlagError } from "./featureFlag.js";

describe("withFeatureFlagError", () => {
  it("returns the result of a successful request", async () => {
    await expect(withFeatureFlagError(async () => 42)).resolves.toBe(42);
  });

  it("maps the API's disabled-feature message to a coded, non-retryable error", async () => {
    const error = await withFeatureFlagError(async () => {
      throw new Error("This feature is not yet enabled for your organization.");
    }).catch((caught) => caught);
    expect(error).toBeInstanceOf(Errors.IncurError);
    expect(error).toMatchObject({ code: FEATURE_NOT_ENABLED, retryable: false });
    expect(error.message).toBe("Monitoring is not yet enabled for your organization.");
  });

  it("rethrows unrelated errors untouched", async () => {
    const original = new Error("name: This field is required.");
    await expect(
      withFeatureFlagError(async () => {
        throw original;
      }),
    ).rejects.toBe(original);
  });
});
