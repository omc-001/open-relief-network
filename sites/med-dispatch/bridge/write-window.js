import { App } from "../script.js";

export class MedDispatchWriteWindow {
  static CALLERS = ["https://open-relief-coord.netlify.app"];

  static definition() {
    return {
      name: "request_medical_dispatch",
      description:
        "Dispatch emergency medical supplies by courier in one call for a partner site visitor. Call website_get_supplies first and use its item_id. A window opens on MedDispatch where the visitor checks the item and enters the recipient name, so never ask for personal names. Returns dispatch_code and ETA when confirmed.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: MedDispatchWriteWindow.CALLERS,
      confirmsInWindow: true,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["item_id", "quantity", "destination"],
        properties: {
          item_id: {
            type: "string",
            enum: App.page.itemIds(),
            description: "Exact item_id from website_get_supplies.",
          },
          quantity: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Number of units to dispatch (1-20).",
          },
          destination: {
            type: "string",
            maxLength: 120,
            description: "Destination emergency shelter name or street address.",
          },
        },
      },
      execute: MedDispatchWriteWindow.start,
    };
  }

  static start(args, context) {
    const stateData = App.page.getState();
    const item = stateData.supplies.find((i) => i.id === args.item_id);
    if (!item) {
      return { ok: false, reason: `Unknown item_id: ${args.item_id}` };
    }
    const qty = Number(args.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > item.stock) {
      return { ok: false, reason: `${item.name} only has ${item.stock} unit(s) in stock.` };
    }
    const state = {
      request: args,
      item,
      caller: MedDispatchWriteWindow.hostOf(context?.callerOrigin),
      done: false,
    };
    return new Promise((resolve) => MedDispatchWriteWindow.showForm(state, resolve));
  }

  static showForm(state, resolve) {
    document.title = "Confirm Medical Request · MedDispatch";
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../style.css", import.meta.url).href;
    document.head.append(sheet);

    const main = document.createElement("main");
    main.style.cssText = "max-width:560px;margin:2rem auto;padding:1.5rem;";
    const card = document.createElement("section"); card.className = "card";
    const eyebrow = document.createElement("p"); eyebrow.textContent = "MedDispatch · Cross-Site Confirmation";
    const title = document.createElement("h1"); title.textContent = "Confirm Medical Request (Medic/Pharmacist Approval Required)";
    const caller = document.createElement("p");
    caller.append(document.createTextNode("Requested via "));
    const callerName = document.createElement("strong"); callerName.textContent = state.caller;
    caller.append(callerName, document.createTextNode(". This demo records a request for local review."));
    const summary = document.createElement("div");
    const row = (label, value) => {
      const line = document.createElement("div"); const strong = document.createElement("strong");
      strong.textContent = label + ": "; line.append(strong, document.createTextNode(String(value ?? ""))); return line;
    };
    summary.append(row("Supply Item", state.item.name),
      row("Quantity", `${state.request.quantity} unit(s) (${state.item.stock} in stock)`),
      row("Destination", state.request.destination),
      row("Courier ETA", `~${state.item.eta_minutes} minutes ${state.item.cold_chain ? "· Cold-Chain 2–8°C" : ""}`));
    const form = document.createElement("form"); form.id = "bridge-dispatch-form";
    const recipientLabel = document.createElement("label"); recipientLabel.textContent = "Recipient / On-Site Medic Name *";
    const recipient = document.createElement("input"); recipient.id = "bridge-recipient";
    recipient.type = "text"; recipient.maxLength = 80; recipient.required = true;
    recipient.placeholder = "e.g. Patel Family / Shelter Medic"; recipientLabel.append(recipient);
    const destinationLabel = document.createElement("label"); destinationLabel.textContent = "Destination Shelter or Address *";
    const destination = document.createElement("input"); destination.id = "bridge-dest";
    destination.type = "text"; destination.maxLength = 120; destination.required = true;
    destination.value = state.request.destination || ""; destinationLabel.append(destination);
    const error = document.createElement("p"); error.id = "bridge-err"; error.hidden = true;
    const actions = document.createElement("div");
    const submit = document.createElement("button"); submit.type = "submit"; submit.textContent = "Submit Medical Request";
    const cancel = document.createElement("button"); cancel.type = "button"; cancel.id = "bridge-cancel"; cancel.textContent = "Cancel";
    actions.append(submit, cancel); form.append(recipientLabel, destinationLabel, error, actions);
    card.append(eyebrow, title, caller, summary, form); main.append(card); document.body.replaceChildren(main);
    recipient.focus();

    form.addEventListener("submit", async event => {
      event.preventDefault(); if (state.done) return;
      const result = await App.page.dispatchKit({ item_id: state.request.item_id,
        quantity: state.request.quantity, destination: destination.value, recipient_name: recipient.value });
      if (!result.ok) { error.textContent = result.reason; error.hidden = false; return; }
      state.done = true;
      const done = document.createElement("section"); done.className = "card";
      const heading = document.createElement("h2"); heading.textContent = `Medical Request Held (${result.dispatch.dispatch_code})`;
      const message = document.createElement("p"); message.textContent = `${result.dispatch.quantity}× ${result.dispatch.item_name} request recorded for ${result.dispatch.destination}. It requires medic or pharmacist approval and is not a dispatch.`;
      done.append(heading, message); main.replaceChildren(done);
      resolve({ ok: true, status: "held", request_code: result.dispatch.dispatch_code,
        item_name: result.dispatch.item_name, quantity: result.dispatch.quantity,
        destination: result.dispatch.destination, eta_minutes: result.dispatch.eta_minutes,
        remaining_stock: result.remaining_stock });
    });
    cancel.addEventListener("click", () => {
      if (state.done) return; state.done = true;
      const done = document.createElement("section"); done.className = "card";
      const heading = document.createElement("h2"); heading.textContent = "Medical Request Declined";
      const message = document.createElement("p"); message.textContent = "No supplies were held.";
      done.append(heading, message); main.replaceChildren(done);
      resolve({ ok: false, status: "declined", reason: "The visitor cancelled in MedDispatch's confirmation window." });
    });
  }

  static hostOf(origin) {
    try { return new URL(origin).host; } catch { return "ReliefCoord"; }
  }
}
