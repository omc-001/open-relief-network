import { App } from "../script.js";
const publicState = () => {
  const state = App.page.getState();
  return { site: state.site, version: state.version, updated_at: state.updated_at,
    total_open_beds: state.shelters.reduce((sum, item) => sum + item.available_beds, 0),
    shelters: state.shelters.map(({id,name,zone,address,total_beds,available_beds,wheelchair_accessible,family_zone,pets_allowed,backup_power}) => ({id,name,zone,address,total_beds,available_beds,wheelchair_accessible,family_zone,pets_allowed,backup_power})) };
};

import { ShelterWriteWindow } from "./write-window.js";

export function registerActions(actions) {
  actions.register({
    name: "get_shelters",
    description:
      "Read all emergency shelters, live open bed counts, accessibility tags (wheelchair_accessible, family_zone, pets_allowed, backup_power), addresses, capacity, and accessibility.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["https://open-relief-coord.netlify.app"],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: publicState,
  });

  actions.register(ShelterWriteWindow.definition());
}

