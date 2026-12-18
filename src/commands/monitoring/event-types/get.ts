import { Cli, z } from "incur";
import { NotFoundError } from "../../../errors.js";
import { requestFailure } from "../../../utils/failure.js";
import { documentOptions, printDocument } from "../../../utils/monitoring/document.js";
import { nonBlank } from "../../../utils/validation.js";
import { fetchEventTypes } from "./fetch.js";
import { eventTypeSchema } from "./schemas.js";

export default Cli.command({
  outputPolicy: "agent-only",
  description: "Show one event type a Monitoring Subscription can deliver",
  output: eventTypeSchema,
  args: z.object({
    eventType: nonBlank.describe('ID of the event type, such as "instance.deployed"'),
  }),
  options: z.object({ ...documentOptions() }),
  alias: { output: "o" },
  async run(context) {
    const {
      args: { eventType },
      options,
    } = context;

    try {
      const match = (await fetchEventTypes()).find(({ id }) => id === eventType);
      if (!match)
        throw new NotFoundError({
          message: `Event type ${eventType} not found`,
        });
      printDocument(match, options);
      return context.ok(match, {
        cta: {
          commands: [
            {
              command: "monitoring subscriptions create",
              description: "Subscribe to this event type",
              options: { event: [match.id] },
            },
          ],
        },
      });
    } catch (error) {
      return context.error(requestFailure(error, "EVENT_TYPE_GET_FAILED", true));
    }
  },
});
