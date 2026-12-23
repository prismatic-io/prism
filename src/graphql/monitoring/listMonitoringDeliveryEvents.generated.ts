import type { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";
import type * as Types from "../schema.generated.js";

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never };
export type EventFilterGroup = {
  filters: Array<EventFilterInput>;
  /** Nested filter groups combined under this group's operator. */
  groups?: Array<EventFilterGroup> | null | undefined;
  operator: LogicalOperator;
};

export type EventFilterInput = {
  keyPath: string;
  operator: FilterOperator;
  value?: unknown;
};

export type EventOrder = {
  direction: OrderDirection;
  field: EventOrderField;
};

export type EventOrderField =
  | "CUSTOMER"
  | "FLOW"
  | "FLOW_CONFIG"
  | "INSTANCE"
  | "INTEGRATION"
  | "LOG_TYPE"
  | "MESSAGE"
  | "OCCURRED_AT"
  | "SEVERITY"
  | "TIMESTAMP";

export type FilterOperator =
  | "CONTAINS"
  | "EQ"
  | "GTE"
  | "IN"
  | "IS_NULL"
  | "LTE"
  | "NOT_EQ"
  | "STARTS_WITH";

export type LogicalOperator = "AND" | "OR";

/** Represents the supported sort order directions. */
export type OrderDirection = "ASC" | "DESC";

export type ListMonitoringDeliveryEventsQueryVariables = Exact<{
  first?: number | null | undefined;
  after?: string | null | undefined;
  since: string;
  until: string;
  filterGroups?: Array<Types.EventFilterGroup> | Types.EventFilterGroup | null | undefined;
  orderBy?: Types.EventOrder | null | undefined;
}>;

export type ListMonitoringDeliveryEventsQuery = {
  events: {
    nodes: Array<
      | { __typename: "ExecutionLifecycleEvent"; id: string; timestamp: string }
      | { __typename: "ExecutionSectionEvent"; id: string; timestamp: string }
      | { __typename: "LogEvent"; id: string; timestamp: string }
      | { __typename: "StepResultEvent"; id: string; timestamp: string }
      | { __typename: "TriggerPayloadEvent"; id: string; timestamp: string }
      | {
          __typename: "WebhookDeliveryEvent";
          eventType: string;
          destinationId: string | null;
          subscriptionId: string | null;
          succeeded: boolean;
          statusCode: number | null;
          failureReason: string | null;
          attemptCount: number | null;
          id: string;
          timestamp: string;
        }
    >;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  };
};

export const ListMonitoringDeliveryEventsDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "listMonitoringDeliveryEvents" },
      variableDefinitions: [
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
          variable: { kind: "Variable", name: { kind: "Name", value: "filterGroups" } },
          type: {
            kind: "ListType",
            type: {
              kind: "NonNullType",
              type: { kind: "NamedType", name: { kind: "Name", value: "EventFilterGroup" } },
            },
          },
        },
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "orderBy" } },
          type: { kind: "NamedType", name: { kind: "Name", value: "EventOrder" } },
        },
      ],
      selectionSet: {
        kind: "SelectionSet",
        selections: [
          {
            kind: "Field",
            name: { kind: "Name", value: "events" },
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
              {
                kind: "Argument",
                name: { kind: "Name", value: "typeIn" },
                value: {
                  kind: "ListValue",
                  values: [{ kind: "EnumValue", value: "WEBHOOK_DELIVERY" }],
                },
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
              {
                kind: "Argument",
                name: { kind: "Name", value: "filterGroups" },
                value: { kind: "Variable", name: { kind: "Name", value: "filterGroups" } },
              },
              {
                kind: "Argument",
                name: { kind: "Name", value: "orderBy" },
                value: { kind: "Variable", name: { kind: "Name", value: "orderBy" } },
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
                      { kind: "Field", name: { kind: "Name", value: "__typename" } },
                      { kind: "Field", name: { kind: "Name", value: "id" } },
                      { kind: "Field", name: { kind: "Name", value: "timestamp" } },
                      {
                        kind: "InlineFragment",
                        typeCondition: {
                          kind: "NamedType",
                          name: { kind: "Name", value: "WebhookDeliveryEvent" },
                        },
                        selectionSet: {
                          kind: "SelectionSet",
                          selections: [
                            { kind: "Field", name: { kind: "Name", value: "eventType" } },
                            { kind: "Field", name: { kind: "Name", value: "destinationId" } },
                            { kind: "Field", name: { kind: "Name", value: "subscriptionId" } },
                            { kind: "Field", name: { kind: "Name", value: "succeeded" } },
                            { kind: "Field", name: { kind: "Name", value: "statusCode" } },
                            { kind: "Field", name: { kind: "Name", value: "failureReason" } },
                            { kind: "Field", name: { kind: "Name", value: "attemptCount" } },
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
} as unknown as DocumentNode<
  ListMonitoringDeliveryEventsQuery,
  ListMonitoringDeliveryEventsQueryVariables
>;
