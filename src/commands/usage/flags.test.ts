import { z } from "incur";
import { describe, expect, it } from "vitest";
import { applyLegacyOptionConstraints } from "../../compatibility.js";
import { periodOptions, toUsageArguments, usageOptionValues } from "./flags.js";

const now = new Date("2026-12-26T23:30:00.000Z");
const unfiltered = {
  customers: null,
  integrations: null,
  workflows: null,
  instances: null,
  instanceType: null,
};
const range = (first: string, last: string) => ({
  timestampGte: `${first}T00:00:00.000Z`,
  timestampLte: `${last}T23:59:59.999Z`,
});

describe("toUsageArguments", () => {
  it.each([
    ["current-month", "2026-12-01"],
    ["last-14-days", "2026-12-13"],
    ["last-7-days", "2026-12-20"],
  ] as const)("sends --period %s as the UTC days from %s to today", (period, first) => {
    expect(toUsageArguments({ period }, now)).toEqual({
      ...range(first, "2026-12-26"),
      ...unfiltered,
    });
  });

  it("uses the current month without a period or a range", () => {
    expect(toUsageArguments({}, now)).toEqual({
      ...range("2026-12-01", "2026-12-26"),
      ...unfiltered,
    });
  });

  it("counts days back across a month and a year", () => {
    const january = new Date("2027-01-05T08:00:00.000Z");
    expect(toUsageArguments({ period: "last-7-days" }, january)).toMatchObject(
      range("2026-12-30", "2027-01-05"),
    );
    expect(toUsageArguments({ period: "last-14-days" }, january)).toMatchObject(
      range("2026-12-23", "2027-01-05"),
    );
    expect(
      toUsageArguments({ period: "last-14-days" }, new Date("2027-03-05T00:00:00.000Z")),
    ).toMatchObject(range("2027-02-20", "2027-03-05"));
  });

  it("uses the UTC day, not the local day", () => {
    expect(
      toUsageArguments({ period: "current-month" }, new Date("2026-12-01T00:30:00.000Z")),
    ).toMatchObject(range("2026-12-01", "2026-12-01"));
    expect(
      toUsageArguments({ period: "current-month" }, new Date("2026-11-30T23:30:00.000Z")),
    ).toMatchObject(range("2026-11-01", "2026-11-30"));
  });

  it("sends a custom range of dates with the filters", () => {
    expect(
      toUsageArguments(
        {
          since: "2026-11-01",
          until: "2026-11-30",
          customer: ["c1", "c2"],
          integration: ["i"],
          workflow: ["w1", "w2"],
          instance: ["n"],
          type: "workflow",
        },
        now,
      ),
    ).toEqual({
      ...range("2026-11-01", "2026-11-30"),
      customers: ["c1", "c2"],
      integrations: ["i"],
      workflows: ["w1", "w2"],
      instances: ["n"],
      instanceType: "WORKFLOW",
    });
  });

  it("turns durations into UTC dates and ends a range today by default", () => {
    expect(toUsageArguments({ since: "30d" }, now)).toMatchObject(
      range("2026-11-26", "2026-12-26"),
    );
    expect(toUsageArguments({ since: "8w", until: "1w" }, now)).toMatchObject(
      range("2026-10-31", "2026-12-19"),
    );
  });

  it.each(["2h", "15m", "2026-11-01T10:00:00Z", "2026-02-30", "yesterday"])(
    "refuses %s as a usage date",
    (since) => {
      expect(() => toUsageArguments({ since }, now)).toThrow(
        expect.objectContaining({
          code: "INVALID_USAGE_PERIOD",
          exitCode: 2,
          hint: "Use a date such as 2026-11-01 or a duration in days such as 30d.",
        }),
      );
    },
  );

  it("maps --type integration to INTEGRATION", () => {
    expect(toUsageArguments({ type: "integration" }, now)).toMatchObject({
      instanceType: "INTEGRATION",
    });
  });

  it("sends each ID one time", () => {
    expect(toUsageArguments({ customer: ["c1", "c2", "c1"] }, now)).toMatchObject({
      customers: ["c1", "c2"],
    });
  });

  it("accepts 100 IDs and refuses 101 for one filter", () => {
    const ids = (count: number) => Array.from({ length: count }, (_, index) => `id-${index}`);
    expect(toUsageArguments({ instance: ids(100) }, now).instances).toHaveLength(100);
    expect(() => toUsageArguments({ instance: ids(101) }, now)).toThrow(
      expect.objectContaining({
        code: "INVALID_USAGE_FILTER",
        exitCode: 2,
        message: "--instance takes at most 100 IDs; 101 were given.",
      }),
    );
  });

  it("refuses a comma-separated list with a hint to repeat the option", () => {
    expect(() => toUsageArguments({ customer: ["c1,c2"] }, now)).toThrow(
      expect.objectContaining({
        code: "INVALID_USAGE_FILTER",
        exitCode: 2,
        hint: "Repeat --customer for each ID.",
      }),
    );
  });

  it.each(["customer", "integration", "workflow", "instance"] as const)(
    "refuses a blank --%s ID",
    (option) => {
      expect(() => toUsageArguments({ [option]: [" "] }, now)).toThrow(
        expect.objectContaining({
          code: "INVALID_USAGE_FILTER",
          exitCode: 2,
          message: `--${option} needs an ID.`,
        }),
      );
    },
  );

  it("refuses --until without --since", () => {
    expect(() => toUsageArguments({ until: "2026-11-30" }, now)).toThrow(
      expect.objectContaining({ code: "INVALID_USAGE_PERIOD" }),
    );
  });
});

describe("periodOptions", () => {
  const schema = applyLegacyOptionConstraints(z.object(periodOptions()));

  it("refuses --period with --since or --until", () => {
    expect(schema.safeParse({ period: "last-7-days", since: "7d" }).success).toBe(false);
    expect(schema.safeParse({ period: "last-7-days", until: "1d" }).success).toBe(false);
    expect(schema.safeParse({ since: "7d", until: "1d" }).success).toBe(true);
  });
});

describe("usageOptionValues", () => {
  it("repeats only the usage options that were given, with every ID", () => {
    expect(
      usageOptionValues({
        period: "last-7-days",
        customer: ["c1", "c2"],
        workflow: ["w1", "w2"],
        type: "workflow",
      }),
    ).toEqual({
      period: "last-7-days",
      customer: ["c1", "c2"],
      workflow: ["w1", "w2"],
      type: "workflow",
    });
  });
});
