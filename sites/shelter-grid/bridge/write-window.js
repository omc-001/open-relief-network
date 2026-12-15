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
    state.resolve = resolve;
    document.title = "Confirm Bed Reservation Â· ShelterGrid";
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../style.css", import.meta.url).href;
    document.head.append(sheet);

    const main = document.createElement("main");
    main.style.maxWidth = "560px";
    main.style.margin = "2rem auto";
    main.style.padding = "1.5rem";
    main.innerHTML = `
      <section class="card" style="padding:1.5rem;">
        <p style="font-size:0.8rem;font-weight:700;color:#0f766e;text-transform:uppercase;">ShelterGrid Â· Cross-Site Confirmation</p>
        <h1 style="margin:0.25rem 0 0.75rem;">Confirm Emergency Bed Reservation</h1>
        <p style="color:#475569;font-size:0.92rem;">Requested via <strong>${state.caller}</strong>. Your family details stay directly on ShelterGrid and are never shared with the calling LLM.</p>
        <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:0.9rem;margin:1rem 0;">
          <div><strong>Shelter:</strong> ${state.shelter.name} (${state.shelter.zone})</div>
          <div><strong>Address:</strong> ${state.shelter.address}</div>
          <div><strong>Beds Requested:</strong> ${state.request.beds} (of ${state.shelter.available_beds} open)</div>
          ${state.request.special_needs ? `<div><strong>Notes:</strong> ${state.request.special_needs}</div>` : ""}
        </div>
        <form id="bridge-reserve-form" style="display:grid;gap:0.85rem;">
          <label style="display:grid;gap:0.3rem;font-weight:600;">
            Guest or Family Name *
            <input id="bridge-guest" type="text" maxlength="80" required placeholder="e.g. Patel Family" style="padding:0.6rem;border:1px solid #cbd5e1;border-radius:6px;" />
          </label>
          <label style="display:grid;gap:0.3rem;font-weight:600;">
            Accessibility / Special Needs
            <input id="bridge-needs" type="text" maxlength="160" value="${(state.request.special_needs || "").replace(/"/g, "&quot;")}" style="padding:0.6rem;border:1px solid #cbd5e1;border-radius:6px;" />
          </label>
          <p id="bridge-err" style="color:#dc2626;font-size:0.88rem;margin:0;" hidden></p>
          <div style="display:flex;gap:0.75rem;margin-top:0.4rem;">
            <button type="submit" style="background:#0f766e;color:#fff;border:none;padding:0.65rem 1.1rem;border-radius:6px;font-weight:600;cursor:pointer;">Confirm ${state.request.beds} Bed(s)</button>
            <button type="button" id="bridge-cancel" style="background:#e2e8f0;color:#1e293b;border:none;padding:0.65rem 1.1rem;border-radius:6px;font-weight:600;cursor:pointer;">Cancel</button>
          </div>
        </form>
      </section>
    `;
    document.body.replaceChildren(main);
    const guestInput = document.getElementById("bridge-guest");
    guestInput.focus();

    document.getElementById("bridge-reserve-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (state.done) return;
      const res = App.page.reserveBeds({
        shelter_id: state.request.shelter_id,
        beds: state.request.beds,
        guest_name: guestInput.value,
        special_needs: document.getElementById("bridge-needs").value,
      });
      if (!res.ok) {
        const err = document.getElementById("bridge-err");
        err.textContent = res.reason;
        err.hidden = false;
        return;
      }
      state.done = true;
      main.innerHTML = `<section class="card" style="padding:1.5rem;"><h2>Beds Reserved (${res.reservation.reservation_code})</h2><p>${res.reservation.beds} bed(s) confirmed at <strong>${res.reservation.shelter_name}</strong>. You may close this window.</p></section>`;
      resolve({
        ok: true,
        reservation_code: res.reservation.reservation_code,
        shelter_name: res.reservation.shelter_name,
        address: res.reservation.address,
        beds: res.reservation.beds,
        remaining_beds: res.remaining_beds,
        note: "Confirmed in ShelterGrid window.",
      });
    });

    document.getElementById("bridge-cancel").addEventListener("click", () => {
      if (state.done) return;
      state.done = true;
      main.innerHTML = `<section class="card" style="padding:1.5rem;"><h2>Reservation Cancelled</h2><p>No beds were reserved.</p></section>`;
      resolve({ ok: false, reason: "The visitor cancelled in ShelterGrid's confirmation window." });
    });
  }

  static hostOf(origin) {
    try { return new URL(origin).host; } catch { return "ReliefCoord"; }
  }
}
