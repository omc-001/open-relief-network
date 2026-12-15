import { App } from "../script.js";
import { ShelterWriteWindow } from "./write-window.js";

export function registerActions(actions) {
  actions.register({
    name: "get_shelters",
    description:
      "Read all emergency shelters, live open bed counts, accessibility tags (wheelchair_accessible, family_zone, pets_allowed, backup_power), addresses, and confirmed reservations.",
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

  actions.register(ShelterWriteWindow.definition());
}
