import { expect, it } from "vitest";
import { getInputs } from "./inputs.js";

it("extracts typed fields alongside OpenAPI 3.1 boolean schemas", () => {
  const { bodyInputs } = getInputs({
    responses: {},
    requestBody: {
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: { forbidden: false, unrestricted: true },
            allOf: [
              true,
              { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
            ],
          },
        },
      },
    },
  });
  expect(bodyInputs).toMatchObject([{ key: "name", required: true }]);
});
