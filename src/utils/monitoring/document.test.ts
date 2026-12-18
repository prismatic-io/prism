import { describe, expect, it, vi } from "vitest";
import { isAgentExecution, writeCommandOutput } from "../../command.js";
import { printDocument, withoutNullish } from "./document.js";

vi.mock(import("../../command.js"), async (importOriginal) => ({
  ...(await importOriginal()),
  isAgentExecution: vi.fn(() => false),
  writeCommandOutput: vi.fn(),
}));

describe("printDocument", () => {
  it("prints YAML by default and JSON on request", () => {
    printDocument({ name: "A" }, {});
    printDocument({ name: "A" }, { output: "json" });
    expect(vi.mocked(writeCommandOutput).mock.calls).toEqual([
      ["name: A\n"],
      ['{\n  "name": "A"\n}'],
    ]);
  });

  it("prints nothing for agents, who receive the returned object", () => {
    vi.mocked(isAgentExecution).mockReturnValue(true);
    printDocument({ name: "A" }, {});
    expect(writeCommandOutput).not.toHaveBeenCalled();
  });
});

describe("withoutNullish", () => {
  it("drops null and undefined but keeps false, zero, and empty strings", () => {
    expect(withoutNullish({ a: null, b: undefined, c: false, d: 0, e: "" })).toEqual({
      c: false,
      d: 0,
      e: "",
    });
  });
});
