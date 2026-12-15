import { App } from "../script.js";
import { MedDispatchWriteWindow } from "./write-window.js";

export function registerActions(actions) {
  actions.register({
    name: "get_supplies",
    description:
      "Read live emergency medical supply inventory, stock counts, cold-chain status, courier ETAs, and active dispatches.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => App.page.getState(),
  });

  actions.register(MedDispatchWriteWindow.definition());
}
