import { Cli, z } from "incur";
import { requestFailure } from "../../../utils/failure.js";
import { printTable, tableFlags } from "../../../utils/table.js";
import { fetchEventTypes } from "./fetch.js";
import { eventTypeRowSchema } from "./schemas.js";

export default Cli.command({
  outputPolicy: "agent-only",
  description: "List the event types a Monitoring Subscription can deliver",
  output: z.object({ items: z.array(eventTypeRowSchema) }),
  options: z.object({
    entity: z.string().optional().describe('Only event types for this entity, such as "instance"'),
    ...tableFlags(),
  }),
  async run(context) {
    try {
      const { entity, ...flags } = context.options;
      const eventTypes = (await fetchEventTypes()).filter(
        (info) => entity === undefined || info.entity === entity,
      );
      const result = printTable(
        eventTypes,
        {
          id: { minWidth: 8 },
          name: {},
          entity: { extended: true },
          eventType: { extended: true },
        },
        flags,
      );
      return context.ok(result);
    } catch (error) {
      return context.error(requestFailure(error, "EVENT_TYPE_LIST_FAILED", true));
    }
  },
});
