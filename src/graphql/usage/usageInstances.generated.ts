import type { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";
import type * as Types from "../schema.generated.js";

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  T | { [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never };
/** Indicates what kind of Instance, if any, is related to this record. */
export type InstanceType = "INTEGRATION" | "WORKFLOW";

export type UsageInstancesQueryVariables = Exact<{
  timestampGte: string;
  timestampLte: string;
  customers?: Array<string | number> | string | number | null | undefined;
  integrations?: Array<string | number> | string | number | null | undefined;
  workflows?: Array<string | number> | string | number | null | undefined;
  instances?: Array<string | number> | string | number | null | undefined;
  instanceType?: Types.InstanceType | null | undefined;
  first?: number | null | undefined;
  after?: string | null | undefined;
}>;

export type UsageInstancesQuery = {
  usageMetrics: {
    byInstance: {
      nodes: Array<{
        instanceId: string | null;
        instanceName: string | null;
        instanceIsDeleted: boolean;
        customerId: string | null;
        customerName: string | null;
        customerIsDeleted: boolean;
        integrationId: string | null;
        integrationName: string | null;
        integrationIsDeleted: boolean;
        instanceType: Types.InstanceType;
        shareOfSpend: number;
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
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    };
  };
};

export const UsageInstancesDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "usageInstances" },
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
          variable: { kind: "Variable", name: { kind: "Name", value: "first" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "after" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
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
                  name: { kind: "Name", value: "byInstance" },
                  arguments: [
                    {
                      kind: "Argument",
                      name: { kind: "Name", value: "first" },
                      value: { kind: "Variable", name: { kind: "Name", value: "first" } },
                    },
                    {
                      kind: "Argument",
                      name: { kind: "Name", value: "after" },
                      value: { kind: "Variable", name: { kind: "Name", value: "after" } },
                    },
                  ],
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "nodes" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            { kind: "Field", name: { kind: "Name", value: "instanceId" } },
                            { kind: "Field", name: { kind: "Name", value: "instanceName" } },
                            { kind: "Field", name: { kind: "Name", value: "instanceIsDeleted" } },
                            { kind: "Field", name: { kind: "Name", value: "customerId" } },
                            { kind: "Field", name: { kind: "Name", value: "customerName" } },
                            { kind: "Field", name: { kind: "Name", value: "customerIsDeleted" } },
                            { kind: "Field", name: { kind: "Name", value: "integrationId" } },
                            { kind: "Field", name: { kind: "Name", value: "integrationName" } },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "integrationIsDeleted" },
                            },
                            { kind: "Field", name: { kind: "Name", value: "instanceType" } },
                            { kind: "Field", name: { kind: "Name", value: "shareOfSpend" } },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "measures" },
                              selectionSet: {
                                kind: "SelectionSet",
                                selections: [
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "executionCount" },
                                  },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "usageExecutionCount" },
                                  },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "failedExecutionCount" },
                                  },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "usageFailedExecutionCount" },
                                  },
                                  { kind: "Field", name: { kind: "Name", value: "stepCount" } },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "usageStepCount" },
                                  },
                                  { kind: "Field", name: { kind: "Name", value: "spendMbSecs" } },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "usageSpendMbSecs" },
                                  },
                                ],
                              },
                            },
                          ],
                        },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "pageInfo" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            { kind: "Field", name: { kind: "Name", value: "hasNextPage" } },
                            { kind: "Field", name: { kind: "Name", value: "endCursor" } },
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
} as unknown as DocumentNode<UsageInstancesQuery, UsageInstancesQueryVariables>;
