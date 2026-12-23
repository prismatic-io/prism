import { describe, expect, it } from "vitest";
import { decodeGlobalId, encodeGlobalId, requireRawId } from "./globalId.js";

describe("global IDs", () => {
  it("round-trips an ID of the expected type", () => {
    const id = encodeGlobalId("MonitoringSubscription", "abc-123");
    expect(decodeGlobalId("MonitoringSubscription", id)).toBe("abc-123");
  });

  it("rejects an ID of another type or one that is not a global ID", () => {
    expect(decodeGlobalId("MonitoringSubscription", encodeGlobalId("Customer", "abc"))).toBe(
      undefined,
    );
    expect(() => requireRawId("MonitoringSubscription", "subscription", "nope")).toThrow(
      '"nope" is not a valid subscription ID',
    );
  });
});
