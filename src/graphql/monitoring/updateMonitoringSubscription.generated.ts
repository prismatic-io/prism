import type { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";
import type * as Types from "../schema.generated.js";

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never };
export type MonitoringEventTypeInput = {
  entity: string;
  eventType: string;
  /** Optional template for the event payload. */
  payloadTemplate?: string | null | undefined;
};

export type MonitoringScopeEffect = "EXCLUDE" | "INCLUDE";

export type MonitoringScopeInput = {
  effect: MonitoringScopeEffect;
  targetId: string | number;
  targetType: MonitoringScopeTargetType;
};

export type MonitoringScopeTargetType = "CUSTOMER" | "INSTANCE" | "INTEGRATION";

export type MonitoringSubscriptionWarningCode = "EMPTY_DESTINATION_GROUP";

export type UpdateMonitoringSubscriptionInput = {
  /** Whether this Subscription is currently delivering events. */
  active?: boolean | null | undefined;
  /** A unique identifier for the client performing the mutation. */
  clientMutationId?: string | null | undefined;
  /** Additional notes about this Subscription. */
  description?: string | null | undefined;
  destinationIds?: Array<string | number | null | undefined> | null | undefined;
  /** The Subscription to which this event type belongs. */
  eventTypes?: Array<MonitoringEventTypeInput | null | undefined> | null | undefined;
  /** The ID of the MonitoringSubscription to mutate. */
  id?: string | number | null | undefined;
  /** Name of the Subscription. */
  name?: string | null | undefined;
  /** An empty list matches subscribed event types across the organization. Omit on update to keep the existing scopes. */
  scopes?: Array<MonitoringScopeInput | null | undefined> | null | undefined;
};

export type UpdateMonitoringSubscriptionMutationVariables = Exact<{
  input: Types.UpdateMonitoringSubscriptionInput;
}>;

export type UpdateMonitoringSubscriptionMutation = {
  updateMonitoringSubscription: {
    monitoringSubscription: {
      id: string;
      warnings: Array<{ code: Types.MonitoringSubscriptionWarningCode; message: string }>;
    } | null;
    errors: Array<{ field: string; messages: Array<string> }>;
  } | null;
};

export const UpdateMonitoringSubscriptionDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "mutation",
      name: { kind: "Name", value: "updateMonitoringSubscription" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "input" } },
          type: {
            kind: "NonNullType",
            type: {
              kind: "NamedType",
              name: { kind: "Name", value: "UpdateMonitoringSubscriptionInput" },
            },
          },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "updateMonitoringSubscription" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "input" },
                value: { kind: "Variable", name: { kind: "Name", value: "input" } },
              },
            ],
            selectionSet: {
              kind: "SelectionSet",
              selections: [
                {
                  kind: "Field",
                  name: { kind: "Name", value: "monitoringSubscription" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "id" } },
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
                {
                  kind: "Field",
                  name: { kind: "Name", value: "errors" },
                  selectionSet: {
                    kind: "SelectionSet",
                    selections: [
                      { kind: "Field", name: { kind: "Name", value: "field" } },
                      { kind: "Field", name: { kind: "Name", value: "messages" } },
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
  UpdateMonitoringSubscriptionMutation,
  UpdateMonitoringSubscriptionMutationVariables
>;
