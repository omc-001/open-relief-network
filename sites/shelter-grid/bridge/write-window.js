import { App } from "../script.js";

export class ShelterWriteWindow {
  static CALLERS = ["https://open-relief-coord.netlify.app"];

  static definition() {
    return {
      name: "book_shelter_beds",
      description:
        "Reserve emergency shelter beds in one call for a partner site visitor. Call website_get_shelters first and use its shelter_id. A window opens on ShelterGrid where the visitor checks the shelter and enters their family name and needs, so never ask for personal names. Returns reservation_code and shelter details when confirmed.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: ShelterWriteWindow.CALLERS,
      confirmsInWindow: true,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["shelter_id", "beds"],
        properties: {
          shelter_id: {
            type: "string",
            enum: App.page.shelterIds(),
            description: "Exact shelter_id from website_get_shelters.",
          },
          beds: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Number of beds to reserve (1-20).",
          },
          special_needs: {
            type: "string",
            maxLength: 160,
            description: "Optional accessibility or power notes (no personal names).",
          },
        },
      },
      execute: ShelterWriteWindow.start,
    };
  }

  static start(args, context) {
    const stateData = App.page.getState();
    const shelter = stateData.shelters.find((s) => s.id === args.shelter_id);
    if (!shelter) {
      return { ok: false, reason: `Unknown shelter_id: ${args.shelter_id}` };
    }
    const count = Number(args.beds);
    if (!Number.isInteger(count) || count < 1 || count > shelter.available_beds) {
      return { ok: false, reason: `${shelter.name} only has ${shelter.available_beds} open bed(s).` };
    }
    const state = {
      request: args,
      shelter,
      caller: ShelterWriteWindow.hostOf(context?.callerOrigin),
      done: false,
    };
    return new Promise((resolve) => ShelterWriteWindow.showForm(state, resolve));
  }

  static showForm(state, resolve) {
    document.title = "Confirm Bed Reservation · ShelterGrid";
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../style.css", import.meta.url).href;
    document.head.append(sheet);

    const main = document.createElement("main");
    main.style.cssText = "max-width:560px;margin:2rem auto;padding:1.5rem;";
    const card = document.createElement("section"); card.className = "card";
    const eyebrow = document.createElement("p"); eyebrow.textContent = "ShelterGrid · Cross-Site Confirmation";
    const title = document.createElement("h1"); title.textContent = "Confirm Emergency Bed Reservation";
    const caller = document.createElement("p");
    caller.append(document.createTextNode("Requested via "));
    const callerName = document.createElement("strong"); callerName.textContent = state.caller;
    caller.append(callerName, document.createTextNode(". Guest details stay in this browser on ShelterGrid."));
    const summary = document.createElement("div");
    const row = (label, value) => {
      const line = document.createElement("div"); const strong = document.createElement("strong");
      strong.textContent = label + ": "; line.append(strong, document.createTextNode(String(value ?? ""))); return line;
    };
    summary.append(row("Shelter", `${state.shelter.name} (${state.shelter.zone})`),
      row("Address", state.shelter.address),
      row("Beds Requested", `${state.request.beds} (of ${state.shelter.available_beds} open)`));
    if (state.request.special_needs) summary.append(row("Notes", state.request.special_needs));

    const form = document.createElement("form"); form.id = "bridge-reserve-form";
    const guestLabel = document.createElement("label"); guestLabel.textContent = "Guest or Family Name *";
    const guestInput = document.createElement("input"); guestInput.id = "bridge-guest";
    guestInput.type = "text"; guestInput.maxLength = 80; guestInput.required = true;
    guestInput.placeholder = "e.g. Patel Family"; guestLabel.append(guestInput);
    const needsLabel = document.createElement("label"); needsLabel.textContent = "Accessibility / Special Needs";
    const needsInput = document.createElement("input"); needsInput.id = "bridge-needs";
    needsInput.type = "text"; needsInput.maxLength = 160; needsInput.value = state.request.special_needs || "";
    needsLabel.append(needsInput);
    const error = document.createElement("p"); error.id = "bridge-err"; error.hidden = true;
    const actions = document.createElement("div");
    const submit = document.createElement("button"); submit.type = "submit"; submit.textContent = `Confirm ${state.request.beds} Bed(s)`;
    const cancel = document.createElement("button"); cancel.type = "button"; cancel.id = "bridge-cancel"; cancel.textContent = "Cancel";
    actions.append(submit, cancel); form.append(guestLabel, needsLabel, error, actions);
    card.append(eyebrow, title, caller, summary, form); main.append(card); document.body.replaceChildren(main);
    guestInput.focus();

    form.addEventListener("submit", async event => {
      event.preventDefault(); if (state.done) return;
      const result = await App.page.reserveBeds({ shelter_id: state.request.shelter_id,
        beds: state.request.beds, guest_name: guestInput.value, special_needs: needsInput.value });
      if (!result.ok) { error.textContent = result.reason; error.hidden = false; return; }
      state.done = true;
      const done = document.createElement("section"); done.className = "card";
      const heading = document.createElement("h2"); heading.textContent = `Beds Held (${result.reservation.reservation_code})`;
      const message = document.createElement("p"); message.textContent = `${result.reservation.beds} bed(s) held at ${result.reservation.shelter_name}. This is a local demo hold.`;
      done.append(heading, message); main.replaceChildren(done);
      resolve({ ok: true, status: "held", reservation_code: result.reservation.reservation_code,
        shelter_name: result.reservation.shelter_name, address: result.reservation.address,
        beds: result.reservation.beds, remaining_beds: result.remaining_beds });
    });
    cancel.addEventListener("click", () => {
      if (state.done) return; state.done = true;
      const done = document.createElement("section"); done.className = "card";
      const heading = document.createElement("h2"); heading.textContent = "Reservation Declined";
      const message = document.createElement("p"); message.textContent = "No beds were held.";
      done.append(heading, message); main.replaceChildren(done);
      resolve({ ok: false, status: "declined", reason: "The visitor cancelled in ShelterGrid's confirmation window." });
    });
  }

  static hostOf(origin) {
    try { return new URL(origin).host; } catch { return "ReliefCoord"; }
  }
}
