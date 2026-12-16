import type { TypedDocumentNode as DocumentNode } from "@graphql-typed-document-node/core";

/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never };
export type CodeNativeComponentAvailabilityQueryVariables = Exact<{
  componentId: string | number;
}>;

export type CodeNativeComponentAvailabilityQuery = { codeNativeComponentAvailable: boolean | null };

export const CodeNativeComponentAvailabilityDocument = {
  kind: "Document",
  definitions: [
    {
      kind: "OperationDefinition",
      operation: "query",
      name: { kind: "Name", value: "codeNativeComponentAvailability" },
      variableDefinitions: [
        {
          kind: "VariableDefinition",
          variable: { kind: "Variable", name: { kind: "Name", value: "componentId" } },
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
            name: { kind: "Name", value: "codeNativeComponentAvailable" },
            arguments: [
              {
                kind: "Argument",
                name: { kind: "Name", value: "componentId" },
                value: { kind: "Variable", name: { kind: "Name", value: "componentId" } },
              },
            ],
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  CodeNativeComponentAvailabilityQuery,
  CodeNativeComponentAvailabilityQueryVariables
>;
