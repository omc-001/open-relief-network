import { App } from "./script.js";
const publicState = () => {
  const state = App.page.getState();
  return { site: state.site, version: state.version, updated_at: state.updated_at,
    total_open_beds: state.shelters.reduce((sum, item) => sum + item.available_beds, 0),
    shelters: state.shelters.map(({id,name,zone,address,total_beds,available_beds,wheelchair_accessible,family_zone,pets_allowed,backup_power}) => ({id,name,zone,address,total_beds,available_beds,wheelchair_accessible,family_zone,pets_allowed,backup_power})) };
};


class SiteActions {
  static registerActions(actions) {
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

    actions.register({
      name: "reserve_beds",
      description:
        "Reserve emergency shelter beds at a specific shelter. Always call website_get_shelters first to verify shelter_id and available_beds. The browser asks the visitor to confirm before executing.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["shelter_id", "beds", "guest_name"],
        properties: {
          idempotency_key: {
            type: "string",
            maxLength: 120,
            description: "Optional stable key for repeating the same request.",
          },
          shelter_id: {
            type: "string",
            enum: App.page.shelterIds(),
            description: "Exact shelter id from website_get_shelters.",
          },
          beds: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Number of beds to reserve.",
          },
          guest_name: {
            type: "string",
            maxLength: 80,
            description: "Name of the guest or family.",
          },
          special_needs: {
            type: "string",
            maxLength: 160,
            description: "Optional accessibility or medical notes.",
          },
        },
      },
      execute: (args) => App.page.reserveBeds(args),
    });
  }
}

export const registerActions = SiteActions.registerActions;

