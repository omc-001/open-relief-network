import { App } from "../script.js";
const publicState = () => {
  const state = App.page.getState();
  return { site: state.site, version: state.version, updated_at: state.updated_at,
    total_units_in_stock: state.supplies.reduce((sum, item) => sum + item.stock, 0),
    supplies: state.supplies.map(({id,name,category,stock,max_stock,cold_chain,eta_minutes,notes}) => ({id,name,category,stock,max_stock,cold_chain,eta_minutes,notes})) };
};

import { MedDispatchWriteWindow } from "./write-window.js";

export function registerActions(actions) {
  actions.register({
    name: "get_supplies",
    description:
      "Read live emergency medical supply inventory, stock counts, cold-chain status, courier ETAs, and public stock counts.",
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

  actions.register(MedDispatchWriteWindow.definition());
}
