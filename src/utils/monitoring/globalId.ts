import { ValidationError } from "../../errors.js";

export const encodeGlobalId = (type: string, id: string): string =>
  Buffer.from(`${type}:${id}`).toString("base64");

/** Returns the raw ID of a global ID of the given type, or undefined when it is not one. */
export const decodeGlobalId = (type: string, globalId: string): string | undefined => {
  const decoded = Buffer.from(globalId, "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  return separator > 0 && decoded.slice(0, separator) === type
    ? decoded.slice(separator + 1)
    : undefined;
};

export const requireRawId = (type: string, label: string, globalId: string): string => {
  const id = decodeGlobalId(type, globalId);
  if (!id) throw new ValidationError({ message: `"${globalId}" is not a valid ${label} ID` });
  return id;
};
