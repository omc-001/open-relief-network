import { App } from "./script.js";
const publicState = () => {
  const state = App.page.getState();
  return { site: state.site, version: state.version, updated_at: state.updated_at,
    total_units_in_stock: state.supplies.reduce((sum, item) => sum + item.stock, 0),
    supplies: state.supplies.map(({id,name,category,stock,max_stock,cold_chain,eta_minutes,notes}) => ({id,name,category,stock,max_stock,cold_chain,eta_minutes,notes})) };
};


class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_supplies",
      description: "Read live emergency medical supply inventory, stock counts, cold-chain status, courier ETAs, and public stock counts.",
      effect: "read",
      availability: "bridge",
      callerOrigins: ["https://open-relief-coord.netlify.app"],
      inputSchema: {
        type: "object",
        properties: {},
      },
      execute: publicState,
    });

    actions.register({
      name: "dispatch_kit",
      description: "Dispatch emergency medical supplies by courier to a shelter or address. Decrements live stock and generates a dispatch code.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        properties: {
          idempotency_key: {
            type: "string",
            maxLength: 120,
            description: "Optional stable key for repeating the same request.",
          },
          item_id: {
            type: "string",
            enum: App.page.itemIds(),
            description: "Exact medical supply ID (e.g. insulin-cold-pack, portable-oxygen, trauma-first-aid, ors-hydration-box, asthma-inhaler-pack).",
          },
          quantity: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Number of units to dispatch (1–20).",
          },
          destination: {
            type: "string",
            maxLength: 120,
            description: "Destination emergency shelter name or street address.",
          },
          recipient_name: {
            type: "string",
            maxLength: 80,
            description: "Name of the family, patient, or on-site medic receiving the supplies.",
          },
        },
        required: ["item_id", "quantity", "destination", "recipient_name"],
      },
      execute: (args) => App.page.dispatchKit(args),
    });
  }
}

export const registerActions = SiteActions.registerActions;
