import type { InputFieldChoice, InputFieldCollection } from "@prismatic-io/spectral";
import { merge, startCase } from "lodash-es";
import type { OpenAPI, OpenAPIV3, OpenAPIV3_1 } from "openapi-types";
import { cleanIdentifier } from "../../../../utils/identifier.js";
import { type Input, stripUndefined } from "../../utils.js";

type ParameterObject = OpenAPIV3.ParameterObject | OpenAPIV3_1.ParameterObject;

type InputType = {
  type: Input["type"];
  cleanFn: string;
  cleanReturnType?: string;
  allowOptional?: boolean;
  collection?: InputFieldCollection;
  language?: string;
};

const toInputType: {
  [x: string]: InputType;
} = {
  string: {
    type: "string",
    cleanFn: "toString",
    cleanReturnType: "string",
    allowOptional: true,
  },
  integer: {
    type: "string",
    cleanFn: "toNumber",
    cleanReturnType: "number",
    allowOptional: true,
  },
  number: {
    type: "string",
    cleanFn: "toNumber",
    cleanReturnType: "number",
    allowOptional: true,
  },
  boolean: {
    type: "boolean",
    cleanFn: "toBool",
    cleanReturnType: "boolean",
    allowOptional: false,
  },
  object: {
    type: "code",
    language: "json",
    cleanFn: "toObject",
    cleanReturnType: "object",
    allowOptional: true,
  },
};

type Schema = Exclude<OpenAPIV3.SchemaObject | OpenAPIV3_1.SchemaObject, boolean>;

const isSchema = (
  value: Schema | boolean | OpenAPIV3.ReferenceObject | undefined,
): value is Schema => typeof value === "object" && !("$ref" in value);

const getDefaultValueForType = (schema: Schema): unknown => {
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;

  switch (schema.type) {
    case "string":
      return "";
    case "integer":
    case "number":
      return 0;
    case "boolean":
      return false;
    case "array":
      return [];
    case "object":
      return generateObjectTemplate(schema);
    default:
      return "";
  }
};

const generateObjectTemplate = (schema: Schema): Record<string, unknown> | undefined => {
  if (schema.example !== undefined) return schema.example;

  const properties = schema.properties ?? {};
  if (Object.keys(properties).length === 0) return undefined;

  const template: Record<string, unknown> = {};
  for (const [key, prop] of Object.entries(properties)) {
    if (!isSchema(prop)) continue;
    template[key] = getDefaultValueForType(prop);
  }
  return template;
};

const getInputModel = (schema: Schema): InputFieldChoice[] | undefined => {
  if (schema?.type === "boolean") {
    // No point generating model values for boolean
    return undefined;
  }

  const schemaItems =
    "items" in schema && typeof schema.items === "object" && "enum" in schema.items
      ? schema.items.enum
      : undefined;
  if (schema?.enum || schemaItems) {
    return (schema?.enum || schemaItems || []).map<InputFieldChoice>((v) => ({
      label: startCase(v),
      value: v,
    }));
  }

  // Some schemas unnecessarily nest inside of an allOf so try to handle those.
  const first = schema.allOf?.[0];
  if (isSchema(first)) {
    return (first.enum ?? []).map<InputFieldChoice>((v) => ({
      label: startCase(v),
      value: v,
    }));
  }

  return undefined;
};

const buildInput = (parameter: OpenAPI.Parameter, seenKeys: Set<string>): Input => {
  if ("$ref" in parameter) {
    throw new Error("$ref nodes are not supported.");
  }

  const schemaType = parameter.schema?.type;
  const { type, cleanFn, cleanReturnType, allowOptional } =
    toInputType[schemaType] ?? toInputType.string;

  const required = parameter.required || !allowOptional;
  const clean = required
    ? `(value): ${cleanReturnType} => util.types.${cleanFn}(value)`
    : `(value): ${cleanReturnType} | undefined => value !== undefined && value !== null ? util.types.${cleanFn}(value) : undefined`;

  const { name: paramKey } = parameter;
  const key = seenKeys.has(cleanIdentifier(paramKey))
    ? cleanIdentifier(`other ${paramKey}`)
    : cleanIdentifier(paramKey);
  seenKeys.add(key);

  const input = stripUndefined<Input>({
    upstreamKey: paramKey,
    key,
    label: startCase(paramKey),
    type,
    required,
    comments: parameter.description,
    default: parameter.schema?.default,
    example: parameter.schema?.example,
    model: isSchema(parameter.schema) ? getInputModel(parameter.schema) : undefined,
    clean,
  });
  return input;
};

const getProperties = (schema: Schema): Record<string, Schema> => {
  const properties: Record<string, Schema> = {};
  for (const [name, prop] of Object.entries(schema.properties ?? {})) {
    if (isSchema(prop)) properties[name] = prop;
  }
  return merge(properties, ...(schema.allOf ?? []).filter(isSchema).map(getProperties));
};

const buildBodyInputs = (schema: Schema, seenKeys: Set<string>): Input[] => {
  const requiredIn = (value: Schema): string[] => [
    ...(value.required ?? []),
    ...(value.allOf ?? []).filter(isSchema).flatMap(requiredIn),
  ];
  const requiredKeys = new Set(requiredIn(schema));
  const properties = getProperties(schema);

  return Object.entries(properties)
    .filter(([, prop]) => !prop.readOnly) // Don't create inputs for readonly properties
    .map<Input>(([propKey, prop]) => {
      const schemaType = prop?.type;
      let inputType: InputType;

      if (schemaType === "array") {
        inputType = formatArrayInput(
          prop as OpenAPIV3.ArraySchemaObject | OpenAPIV3_1.ArraySchemaObject,
        );
      } else {
        inputType = toInputType[schemaType as string] ?? toInputType.string;
      }

      const { type, cleanFn, cleanReturnType, allowOptional, collection, language } = inputType;

      const required = requiredKeys.has(propKey) || !allowOptional;
      let clean: string | undefined;

      if (schemaType === "array") {
        clean = `(values) => ((values as unknown[]) || []).map((value) => util.types.${cleanFn}(value))`;
      } else {
        clean = required
          ? `(value): ${cleanReturnType} => util.types.${cleanFn}(value)`
          : `(value): ${cleanReturnType} | undefined => value !== undefined && value !== null ? util.types.${cleanFn}(value) : undefined`;
      }

      const key = seenKeys.has(cleanIdentifier(propKey))
        ? cleanIdentifier(`other ${propKey}`)
        : cleanIdentifier(propKey);
      seenKeys.add(key);

      // For object types, generate a JSON template as the default value
      let defaultValue = prop.default;
      if (schemaType === "object" && defaultValue === undefined) {
        const template = generateObjectTemplate(prop);
        if (template !== undefined) {
          defaultValue = JSON.stringify(template, null, 2);
        }
      }

      return stripUndefined<Input>({
        upstreamKey: propKey,
        key,
        label: startCase(propKey),
        type,
        collection,
        language,
        required,
        comments: prop.description,
        default: defaultValue,
        example: prop.example,
        model: getInputModel(prop),
        clean,
      });
    });
};

export const getInputs = (
  operation: OpenAPIV3.OperationObject | OpenAPIV3_1.OperationObject,
  sharedParameters: ParameterObject[] = [],
): {
  headerInputs: Input[];
  pathInputs: Input[];
  queryInputs: Input[];
  bodyInputs: Input[];
  payloadContentType: string;
} => {
  if (typeof operation.requestBody !== "undefined" && "$ref" in operation.requestBody) {
    throw new Error("All refs should be resolved before computing Inputs.");
  }

  const seenKeys = new Set<string>(["connection"]);

  // Merge in Path Item level parameters with the specific parameters to this Operation.
  // Some specs have the same input defined at path and at operation level. Dedupe them.
  const parameters = Object.values<ParameterObject>(
    [...sharedParameters, ...(operation.parameters ?? [])].reduce((result, p) => {
      // Refs are unsupported.
      if ("$ref" in p) {
        return result;
      }

      return { ...result, [p.name]: p };
    }, {}),
  );

  const headerInputs = (parameters ?? [])
    .filter((p) => p.in === "header")
    .map((p) => buildInput(p, seenKeys));

  const pathInputs = (parameters ?? [])
    .filter((p) => p.in === "path")
    .map((p) => buildInput(p, seenKeys));

  const queryInputs = (parameters ?? [])
    .filter((p) => p.in === "query")
    .map((p) => buildInput(p, seenKeys));

  const requestBodySchema = operation.requestBody?.content?.["application/json"]?.schema;
  if (typeof requestBodySchema === "object" && "$ref" in requestBodySchema) {
    throw new Error("All refs should be resolved before computing Inputs.");
  }
  const bodyInputs =
    typeof requestBodySchema !== "object" ? [] : buildBodyInputs(requestBodySchema, seenKeys);

  return {
    headerInputs,
    pathInputs,
    queryInputs,
    bodyInputs,
    payloadContentType: "application/json",
  };
};

const formatArrayInput = (schema: OpenAPIV3.ArraySchemaObject | OpenAPIV3_1.ArraySchemaObject) => {
  const { items } = schema;
  if (typeof items === "object" && "type" in items) {
    if (items.type === "object") {
      // TODO: Inputs that are arrays of objects with validations on the object are not in scope
      // at this time. This approach provides bare bones support.
      return {
        type: "code" as Input["type"],
        language: "json",
        cleanFn: "toObject",
      };
    } else {
      const mapped = toInputType[items.type as string] ?? toInputType.string;
      return {
        type: mapped.type,
        collection: "valuelist" as InputFieldCollection,
        required: "minimum" in items && items.minimum,
        cleanFn: mapped.cleanFn,
      };
    }
  } else {
    return toInputType.string;
  }
};
