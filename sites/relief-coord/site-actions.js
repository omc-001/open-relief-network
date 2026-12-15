import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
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