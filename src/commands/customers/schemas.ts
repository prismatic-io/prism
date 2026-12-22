import { z } from "incur";

export { nonBlank, pageInfoSchema } from "../../utils/validation.js";

// Column selection makes fields optional; values retain their native nullability.
export const customerRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    externalId: z.string().nullable(),
  })
  .partial();
export const customerUserRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    role: z.string(),
    externalId: z.string().nullable(),
  })
  .partial();
export const customerRoleRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
  })
  .partial();
