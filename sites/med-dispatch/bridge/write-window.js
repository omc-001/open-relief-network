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
    state.resolve = resolve;
    document.title = "Confirm Medical Dispatch Â· MedDispatch";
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
        <p style="font-size:0.8rem;font-weight:700;color:#be123c;text-transform:uppercase;">MedDispatch Â· Cross-Site Confirmation</p>
        <h1 style="margin:0.25rem 0 0.75rem;">Confirm Emergency Medical Dispatch</h1>
        <p style="color:#475569;font-size:0.92rem;">Requested via <strong>${state.caller}</strong>. Recipient identity stays directly on MedDispatch and is never shared with the calling LLM.</p>
        <div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;padding:0.9rem;margin:1rem 0;">
          <div><strong>Supply Item:</strong> ${state.item.name}</div>
          <div><strong>Quantity:</strong> ${state.request.quantity} unit(s) (${state.item.stock} in stock)</div>
          <div><strong>Destination:</strong> ${state.request.destination}</div>
          <div><strong>Courier ETA:</strong> ~${state.item.eta_minutes} minutes ${state.item.cold_chain ? "Â· Cold-Chain 2â€“8Â°C" : ""}</div>
        </div>
        <form id="bridge-dispatch-form" style="display:grid;gap:0.85rem;">
          <label style="display:grid;gap:0.3rem;font-weight:600;">
            Recipient / On-Site Medic Name *
            <input id="bridge-recipient" type="text" maxlength="80" required placeholder="e.g. Patel Family / Shelter Medic" style="padding:0.6rem;border:1px solid #cbd5e1;border-radius:6px;" />
          </label>
          <label style="display:grid;gap:0.3rem;font-weight:600;">
            Destination Shelter or Address *
            <input id="bridge-dest" type="text" maxlength="120" required value="${String(state.request.destination || "").replace(/"/g, "&quot;")}" style="padding:0.6rem;border:1px solid #cbd5e1;border-radius:6px;" />
          </label>
          <p id="bridge-err" style="color:#dc2626;font-size:0.88rem;margin:0;" hidden></p>
          <div style="display:flex;gap:0.75rem;margin-top:0.4rem;">
            <button type="submit" style="background:#be123c;color:#fff;border:none;padding:0.65rem 1.1rem;border-radius:6px;font-weight:600;cursor:pointer;">Confirm Courier Dispatch</button>
            <button type="button" id="bridge-cancel" style="background:#e2e8f0;color:#1e293b;border:none;padding:0.65rem 1.1rem;border-radius:6px;font-weight:600;cursor:pointer;">Cancel</button>
          </div>
        </form>
      </section>
    `;
    document.body.replaceChildren(main);
    const recInput = document.getElementById("bridge-recipient");
    recInput.focus();

    document.getElementById("bridge-dispatch-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (state.done) return;
      const res = App.page.dispatchKit({
        item_id: state.request.item_id,
        quantity: state.request.quantity,
        destination: document.getElementById("bridge-dest").value,
        recipient_name: recInput.value,
      });
      if (!res.ok) {
        const err = document.getElementById("bridge-err");
        err.textContent = res.reason;
        err.hidden = false;
        return;
      }
      state.done = true;
      main.innerHTML = `<section class="card" style="padding:1.5rem;"><h2>Courier Dispatched (${res.dispatch.dispatch_code})</h2><p>${res.dispatch.quantity}Ã— <strong>${res.dispatch.item_name}</strong> en route to <strong>${res.dispatch.destination}</strong> (ETA ~${res.dispatch.eta_minutes} min). You may close this window.</p></section>`;
      resolve({
        ok: true,
        dispatch_code: res.dispatch.dispatch_code,
        item_name: res.dispatch.item_name,
        quantity: res.dispatch.quantity,
        destination: res.dispatch.destination,
        eta_minutes: res.dispatch.eta_minutes,
        remaining_stock: res.remaining_stock,
        note: "Dispatched via MedDispatch confirmation window.",
      });
    });

    document.getElementById("bridge-cancel").addEventListener("click", () => {
      if (state.done) return;
      state.done = true;
      main.innerHTML = `<section class="card" style="padding:1.5rem;"><h2>Dispatch Cancelled</h2><p>No supplies were dispatched.</p></section>`;
      resolve({ ok: false, reason: "The visitor cancelled in MedDispatch's confirmation window." });
    });
  }

  static hostOf(origin) {
    try { return new URL(origin).host; } catch { return "ReliefCoord"; }
  }
}
