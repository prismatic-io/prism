import type { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";
import type * as Types from "../schema.generated.js";

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never };
export type DeliveryFailureReason = "CONNECTION_ERROR" | "INVALID_PAYLOAD_TEMPLATE" | "TIMEOUT";

export type GetMonitoringSubscriptionDeliveriesQueryVariables = Exact<{
  id: string | number;
  since: string;
  until: string;
  after?: string | null | undefined;
  first?: number | null | undefined;
}>;

export type GetMonitoringSubscriptionDeliveriesQuery = {
  monitoringSubscriptionDeliveryMetrics: {
    summary: {
      successCount: number;
      failureCount: number;
      statusCounts: Array<{
        statusCode: number | null;
        succeeded: boolean;
        failureReason: Types.DeliveryFailureReason | null;
        count: number;
      }>;
      lastFailure: {
        timestamp: string;
        statusCode: number | null;
        failureReason: Types.DeliveryFailureReason | null;
        destination: { id: string; name: string } | null;
      } | null;
    };
    destinations: {
      nodes: Array<{
        destination: { id: string; name: string };
        summary: {
          successCount: number;
          failureCount: number;
          statusCounts: Array<{
            statusCode: number | null;
            succeeded: boolean;
            failureReason: Types.DeliveryFailureReason | null;
            count: number;
          }>;
          lastFailure: {
            timestamp: string;
            statusCode: number | null;
            failureReason: Types.DeliveryFailureReason | null;
          } | null;
        };
      }>;
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    };
  } | null;
};

export const GetMonitoringSubscriptionDeliveriesDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "getMonitoringSubscriptionDeliveries" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "id" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "since" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "DateTime" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "until" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "DateTime" } },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "after" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "String" } },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "first" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "Int" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "monitoringSubscriptionDeliveryMetrics" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "subscriptionId" },
                value: { kind: "Variable", name: { kind: "Name", value: "id" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "timestampGte" },
                value: { kind: "Variable", name: { kind: "Name", value: "since" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "timestampLte" },
                value: { kind: "Variable", name: { kind: "Name", value: "until" } },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "summary" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "successCount" } },
                      { kind: "Field", name: { kind: "Name", value: "failureCount" } },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "statusCounts" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            { kind: "Field", name: { kind: "Name", value: "statusCode" } },
                            { kind: "Field", name: { kind: "Name", value: "succeeded" } },
                            { kind: "Field", name: { kind: "Name", value: "failureReason" } },
                            { kind: "Field", name: { kind: "Name", value: "count" } },
                          ],
                        },
                      },
                      {
                        kind: "Field",
                        name: { kind: "Name", value: "lastFailure" },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            { kind: "Field", name: { kind: "Name", value: "timestamp" } },
                            { kind: "Field", name: { kind: "Name", value: "statusCode" } },
                            { kind: "Field", name: { kind: "Name", value: "failureReason" } },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "destination" },
                              selectionSet: {
                                kind: "SelectionSet",
                                selections: [
                                  { kind: "Field", name: { kind: "Name", value: "id" } },
                                  { kind: "Field", name: { kind: "Name", value: "name" } },
                                ],
                              },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "destinations" },
                  arguments: [
                    {
                      kind: "Argument",
                      name: { kind: "Name", value: "after" },
                      value: { kind: "Variable", name: { kind: "Name", value: "after" } },
                    },
                    {
                      kind: "Argument",
                      name: { kind: "Name", value: "first" },
                      value: { kind: "Variable", name: { kind: "Name", value: "first" } },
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
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "destination" },
                              selectionSet: {
                                kind: "SelectionSet",
                                selections: [
                                  { kind: "Field", name: { kind: "Name", value: "id" } },
                                  { kind: "Field", name: { kind: "Name", value: "name" } },
                                ],
                              },
                            },
                            {
                              kind: "Field",
                              name: { kind: "Name", value: "summary" },
                              selectionSet: {
                                kind: "SelectionSet",
                                selections: [
                                  { kind: "Field", name: { kind: "Name", value: "successCount" } },
                                  { kind: "Field", name: { kind: "Name", value: "failureCount" } },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "statusCounts" },
                                    selectionSet: {
                                      kind: "SelectionSet",
                                      selections: [
                                        {
                                          kind: "Field",
                                          name: { kind: "Name", value: "statusCode" },
                                        },
                                        {
                                          kind: "Field",
                                          name: { kind: "Name", value: "succeeded" },
                                        },
                                        {
                                          kind: "Field",
                                          name: { kind: "Name", value: "failureReason" },
                                        },
                                        { kind: "Field", name: { kind: "Name", value: "count" } },
                                      ],
                                    },
                                  },
                                  {
                                    kind: "Field",
                                    name: { kind: "Name", value: "lastFailure" },
                                    selectionSet: {
                                      kind: "SelectionSet",
                                      selections: [
                                        {
                                          kind: "Field",
                                          name: { kind: "Name", value: "timestamp" },
                                        },
                                        {
                                          kind: "Field",
                                          name: { kind: "Name", value: "statusCode" },
                                        },
                                        {
                                          kind: "Field",
                                          name: { kind: "Name", value: "failureReason" },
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
} as unknown as DocumentNode<
  GetMonitoringSubscriptionDeliveriesQuery,
  GetMonitoringSubscriptionDeliveriesQueryVariables
>;
