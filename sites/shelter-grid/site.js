import { App } from "./script.js";

export class AssistantMount {
  static DIALOGS = {
    reserve_beds: {
      title: "Confirm Emergency Bed Reservation?",
      sentence: "This reserves beds and decrements live shelter availability on ShelterGrid.",
      confirm: "Reserve Beds",
      decline: "Don't Reserve",
    },
  };

  static async start() {
    const siteBase = new URL("./", import.meta.url).href;
    const { boot } = await import("./runtime/index.js");
    const booted = await boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
    });
    AssistantMount.defaultReview = booted.engine.onActionConfirm;
    booted.engine.onActionConfirm = AssistantMount.review;
    return booted.engine;
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    if (items.length === 1 && items[0].origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const a = items[0].arguments || {};
      const content = {
        ...AssistantMount.DIALOGS[items[0].action],
        details: {
          "Shelter ID": a.shelter_id || "",
          "Beds": a.beds || "",
          "Guest / Family": a.guest_name || "",
          "Special Needs": a.special_needs || "None",
        },
        exact: `${items[0].action} on ${items[0].origin}\n${JSON.stringify(a, null, 2)}`,
      };
      return await new Promise((resolve) => AssistantMount.openDialog(content, resolve));
    }
    return await AssistantMount.defaultReview(items);
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.style.cssText = "border:1px solid #cbd5e1;border-radius:12px;padding:1.4rem;max-width:460px;box-shadow:0 20px 40px rgba(15,23,42,0.2);";
    dialog.innerHTML = `
      <h2 style="margin:0 0 0.4rem;font-size:1.15rem;">${content.title}</h2>
      <p style="margin:0 0 0.9rem;color:#475569;font-size:0.92rem;">${content.sentence}</p>
      <dl style="display:grid;grid-template-columns:auto 1fr;gap:0.35rem 0.75rem;background:#f0fdfa;padding:0.8rem;border-radius:8px;font-size:0.9rem;margin:0 0 0.9rem;">
        ${Object.entries(content.details).map(([k, v]) => `<dt style="font-weight:600;color:#115e59;">${k}:</dt><dd style="margin:0;color:#0f172a;">${v}</dd>`).join("")}
      </dl>
      <details style="margin-bottom:1rem;font-size:0.82rem;"><summary style="cursor:pointer;color:#64748b;">Technical details</summary><pre style="background:#0f172a;color:#e2e8f0;padding:0.6rem;border-radius:6px;overflow:auto;">${content.exact}</pre></details>
      <div style="display:flex;gap:0.6rem;justify-content:flex-end;">
        <button id="dlg-no" type="button" style="padding:0.5rem 0.95rem;border:1px solid #cbd5e1;background:#fff;border-radius:6px;cursor:pointer;">${content.decline}</button>
        <button id="dlg-yes" type="button" style="padding:0.5rem 0.95rem;border:none;background:#0f766e;color:#fff;font-weight:600;border-radius:6px;cursor:pointer;">${content.confirm}</button>
      </div>
    `;
    dialog.querySelector("#dlg-yes").addEventListener("click", () => dialog.close("confirm"));
    dialog.querySelector("#dlg-no").addEventListener("click", () => dialog.close("decline"));
    dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue === "confirm"); });
    document.body.append(dialog);
    dialog.showModal();
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
