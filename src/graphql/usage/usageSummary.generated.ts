import type { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";
import type * as Types from "../schema.generated.js";

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  T | { [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never };
/** Indicates what kind of Instance, if any, is related to this record. */
export type InstanceType = "INTEGRATION" | "WORKFLOW";

/** The size of a usage interval, in UTC. A week starts on Monday. */
export type UsageInterval = "DAILY" | "MONTHLY" | "WEEKLY" | "YEARLY";

export type UsageSummaryQueryVariables = Exact<{
  timestampGte: string;
  timestampLte: string;
  customers?: Array<string | number> | string | number | null | undefined;
  integrations?: Array<string | number> | string | number | null | undefined;
  workflows?: Array<string | number> | string | number | null | undefined;
  instances?: Array<string | number> | string | number | null | undefined;
  instanceType?: Types.InstanceType | null | undefined;
  filtered: boolean;
}>;

export type UsageSummaryQuery = {
  usageMetrics: {
    interval: Types.UsageInterval;
    timestampGte: string;
    timestampLte: string;
    totals: {
      executionCount: string;
      usageExecutionCount: string;
      failedExecutionCount: string;
      usageFailedExecutionCount: string;
      stepCount: string;
      usageStepCount: string;
      spendMbSecs: string;
      usageSpendMbSecs: string;
    };
    unfilteredTotals?: {
      executionCount: string;
      usageExecutionCount: string;
      failedExecutionCount: string;
      usageFailedExecutionCount: string;
      stepCount: string;
      usageStepCount: string;
      spendMbSecs: string;
      usageSpendMbSecs: string;
    };
  };
};

export const UsageSummaryDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "usageSummary" },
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
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "filtered" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "Boolean" } },
          },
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
                { kind: "Field", name: { kind: "Name", value: "interval" } },
                { kind: "Field", name: { kind: "Name", value: "timestampGte" } },
                { kind: "Field", name: { kind: "Name", value: "timestampLte" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "totals" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "executionCount" } },
                      { kind: "Field", name: { kind: "Name", value: "usageExecutionCount" } },
                      { kind: "Field", name: { kind: "Name", value: "failedExecutionCount" } },
                      { kind: "Field", name: { kind: "Name", value: "usageFailedExecutionCount" } },
                      { kind: "Field", name: { kind: "Name", value: "stepCount" } },
                      { kind: "Field", name: { kind: "Name", value: "usageStepCount" } },
                      { kind: "Field", name: { kind: "Name", value: "spendMbSecs" } },
                      { kind: "Field", name: { kind: "Name", value: "usageSpendMbSecs" } },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "unfilteredTotals" },
                  directives: [
                    {
                      kind: "Directive",
                      name: { kind: "Name", value: "include" },
                      arguments: [
                        {
                          kind: "Argument",
                          name: { kind: "Name", value: "if" },
                          value: { kind: "Variable", name: { kind: "Name", value: "filtered" } },
                        },
                      ],
                    },
                  ],
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "executionCount" } },
                      { kind: "Field", name: { kind: "Name", value: "usageExecutionCount" } },
                      { kind: "Field", name: { kind: "Name", value: "failedExecutionCount" } },
                      { kind: "Field", name: { kind: "Name", value: "usageFailedExecutionCount" } },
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
} as unknown as DocumentNode<UsageSummaryQuery, UsageSummaryQueryVariables>;
