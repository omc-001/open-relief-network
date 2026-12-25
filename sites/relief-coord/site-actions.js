import { App } from "./script.js";
import { createSlip, slipStatus, catalogs, matchShelters } from "./coordination.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "create_slip",
      description: "Create a one-hour, anonymous relief request slip for a shelter and optional medical desk.",
      effect: "irreversible",
      inputSchema: { type: "object", additionalProperties: false, required: ["headcount"], properties: {
        headcount: { type: "integer", minimum: 1, maximum: 100 },
        wheelchair: { type: "boolean" }, backup_power: { type: "boolean" },
        cold_chain: { type: "boolean" }, items: { type: "string", maxLength: 120 },
        shelter: { type: "string", maxLength: 100 }
      } },
      execute: createSlip
    });
    actions.register({
      name: "get_slip_status",
      description: "Read an anonymous slip's locally stored status.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["slip_id"],
        properties: { slip_id: { type: "string" } } },
      execute: ({ slip_id }) => slipStatus(slip_id)
    });
    actions.register({
      name: "match_shelters",
      description: "Compare shelter catalog against headcount, wheelchair, and backup power hard requirements.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["headcount"],
        properties: { headcount: { type: "integer", minimum: 1 }, wheelchair: { type: "boolean" },
          backup_power: { type: "boolean" }, cold_chain: { type: "boolean" } } },
      execute: async need => {
        const feeds = await catalogs();
        return matchShelters({ n: need.headcount, w: need.wheelchair, p: need.backup_power, c: need.cold_chain }, feeds.shelter.shelters);
      }
    });
    actions.register({
      name: "get_hub_state",
      description:
        "Read the ReliefCoord hub state, including verified partner node URLs (ShelterGrid and MedDispatch) and currently logged active relief cases.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    });

    actions.register({
      name: "log_case",
      description:
        "Log a unified disaster relief case on the ReliefCoord hub after coordinating shelter and medical availability. The browser asks the visitor to confirm before executing.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["family_name", "shelter_name"],
        properties: {
          idempotency_key: {
            type: "string",
            maxLength: 120,
            description: "Optional stable key for repeating the same request.",
          },
          family_name: {
            type: "string",
            maxLength: 80,
            description: "Name of the family or resident.",
          },
          shelter_name: {
            type: "string",
            maxLength: 120,
            description: "Matched shelter name from ShelterGrid.",
          },
          medical_items: {
            type: "string",
            maxLength: 140,
            description: "Matched medical supplies from MedDispatch.",
          },
          priority: {
            type: "string",
            enum: ["critical", "high", "standard"],
            description: "Urgency level for the relief case.",
          },
          notes: {
            type: "string",
            maxLength: 200,
            description: "Optional coordination notes or confirmation codes.",
          },
        },
      },
      execute: (args) => App.page.logCase(args),
    });
  }
}

export const registerActions = SiteActions.registerActions;
