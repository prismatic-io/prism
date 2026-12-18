import { z } from "incur";

export const eventTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  entity: z.string(),
  eventType: z.string(),
});

export const eventTypeRowSchema = eventTypeSchema.partial();
