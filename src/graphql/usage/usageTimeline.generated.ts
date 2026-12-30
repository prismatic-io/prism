import type { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";
import type * as Types from "../schema.generated.js";

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  T | { [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never };
/** Indicates what kind of Instance, if any, is related to this record. */
export type InstanceType = "INTEGRATION" | "WORKFLOW";

export type UsageTimelineQueryVariables = Exact<{
  timestampGte: string;
  timestampLte: string;
  customers?: Array<string | number> | string | number | null | undefined;
  integrations?: Array<string | number> | string | number | null | undefined;
  workflows?: Array<string | number> | string | number | null | undefined;
  instances?: Array<string | number> | string | number | null | undefined;
  instanceType?: Types.InstanceType | null | undefined;
}>;

export type UsageTimelineQuery = {
  usageMetrics: {
    intervals: Array<{
      timestamp: string;
      measures: {
        executionCount: string;
        usageExecutionCount: string;
        failedExecutionCount: string;
        usageFailedExecutionCount: string;
        stepCount: string;
        usageStepCount: string;
        spendMbSecs: string;
        usageSpendMbSecs: string;
      };
    }>;
  };
};

export const UsageTimelineDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "usageTimeline" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "timestampGte" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "DateTime" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "timestampLte" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "DateTime" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "customers" } },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "integrations" } },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "workflows" } },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "instances" } },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "instanceType" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "InstanceType" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "usageMetrics" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "timestampGte" },
                value: { kind: "Variable", name: { kind: "Name", value: "timestampGte" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "timestampLte" },
                value: { kind: "Variable", name: { kind: "Name", value: "timestampLte" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "customers" },
                value: { kind: "Variable", name: { kind: "Name", value: "customers" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "integrations" },
                value: { kind: "Variable", name: { kind: "Name", value: "integrations" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "workflows" },
                value: { kind: "Variable", name: { kind: "Name", value: "workflows" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "instances" },
                value: { kind: "Variable", name: { kind: "Name", value: "instances" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "instanceType" },
                value: { kind: "Variable", name: { kind: "Name", value: "instanceType" } },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "intervals" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "timestamp" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "measures" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            { kind: "Field", name: { kind: "Name", value: "executionCount" } },
                            { kind: "Field", name: { kind: "Name", value: "usageExecutionCount" } },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "failedExecutionCount" },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "usageFailedExecutionCount" },
                            },
                            { kind: "Field", name: { kind: "Name", value: "stepCount" } },
                            { kind: "Field", name: { kind: "Name", value: "usageStepCount" } },
                            { kind: "Field", name: { kind: "Name", value: "spendMbSecs" } },
                            { kind: "Field", name: { kind: "Name", value: "usageSpendMbSecs" } },
                          ],
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<UsageTimelineQuery, UsageTimelineQueryVariables>;
