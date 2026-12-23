import type { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";
import type * as Types from "../schema.generated.js";

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never };
export type MonitoringScopeEffect = "EXCLUDE" | "INCLUDE";

export type MonitoringScopeTargetType = "CUSTOMER" | "INSTANCE" | "INTEGRATION";

export type MonitoringSubscriptionWarningCode = "EMPTY_DESTINATION_GROUP";

export type GetMonitoringSubscriptionQueryVariables = Exact<{
  id: string | number;
}>;

export type GetMonitoringSubscriptionQuery = {
  monitoringSubscription: {
    id: string;
    name: string;
    description: string | null;
    active: boolean;
    scopes: Array<{
      effect: Types.MonitoringScopeEffect;
      targetType: Types.MonitoringScopeTargetType;
      targetId: string;
      targetName: string | null;
    }>;
    eventTypes: Array<{ entity: string; eventType: string; payloadTemplate: string | null }>;
    destinations: Array<{ id: string; name: string }>;
    warnings: Array<{ code: Types.MonitoringSubscriptionWarningCode; message: string }>;
  } | null;
};

export const GetMonitoringSubscriptionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "getMonitoringSubscription" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "id" } },
          type: {
            kind: "NonNullType",
            type: { kind: "NamedType", name: { kind: "Name", value: "ID" } },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "monitoringSubscription" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "id" },
                value: { kind: "Variable", name: { kind: "Name", value: "id" } },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                { kind: "Field", name: { kind: "Name", value: "id" } },
                { kind: "Field", name: { kind: "Name", value: "name" } },
                { kind: "Field", name: { kind: "Name", value: "description" } },
                { kind: "Field", name: { kind: "Name", value: "active" } },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "scopes" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "effect" } },
                      { kind: "Field", name: { kind: "Name", value: "targetType" } },
                      { kind: "Field", name: { kind: "Name", value: "targetId" } },
                      { kind: "Field", name: { kind: "Name", value: "targetName" } },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "eventTypes" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "entity" } },
                      { kind: "Field", name: { kind: "Name", value: "eventType" } },
                      { kind: "Field", name: { kind: "Name", value: "payloadTemplate" } },
                    ],
                  },
                },
                {
                  kind: "Field",
                  name: { kind: "Name", value: "destinations" },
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
                  name: { kind: "Name", value: "warnings" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "code" } },
                      { kind: "Field", name: { kind: "Name", value: "message" } },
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
  GetMonitoringSubscriptionQuery,
  GetMonitoringSubscriptionQueryVariables
>;
