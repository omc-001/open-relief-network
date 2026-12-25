import { App } from "./script.js";

export class AssistantMount {
  static DIALOGS = {
    dispatch_kit: {
      title: "Confirm Emergency Medical Dispatch?",
      sentence: "This dispatches medical supplies by courier and decrements depot stock on MedDispatch.",
      confirm: "Dispatch Supplies",
      decline: "Don't Dispatch",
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
          "Supply ID": a.item_id || "",
          "Quantity": a.quantity || "",
          "Destination": a.destination || "",
          "Recipient": a.recipient_name || "",
        },
        exact: `${items[0].action} on ${items[0].origin}\n${JSON.stringify(a, null, 2)}`,
      };
      return await new Promise((resolve) => AssistantMount.openDialog(content, resolve));
    }
    return await AssistantMount.defaultReview(items);
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    if (this.DIALOGS?.create_slip) dialog.className = "assistant-review";
    dialog.style.cssText = "border:1px solid #cbd5e1;border-radius:12px;padding:1.4rem;max-width:460px;box-shadow:0 20px 40px rgba(15,23,42,0.2);";
    const title = document.createElement("h2"); title.textContent = String(content.title || "");
    const sentence = document.createElement("p"); sentence.textContent = String(content.sentence || "");
    const details = document.createElement("dl");
    details.style.cssText = "display:grid;grid-template-columns:auto 1fr;gap:0.35rem 0.75rem;background:#f8fafc;padding:0.8rem;border-radius:8px;font-size:0.9rem;margin:0 0 0.9rem;";
    for (const [label, value] of Object.entries(content.details || {})) {
      const dt = document.createElement("dt"); dt.textContent = label; dt.style.fontWeight = "600";
      const dd = document.createElement("dd"); dd.textContent = String(value ?? ""); dd.style.margin = "0";
      details.append(dt, dd);
    }
    const tech = document.createElement("details"); tech.style.marginBottom = "1rem";
    const summary = document.createElement("summary"); summary.textContent = "Technical details";
    summary.style.cursor = "pointer";
    const pre = document.createElement("pre"); pre.textContent = String(content.exact || "");
    pre.style.cssText = "background:#0f172a;color:#e2e8f0;padding:0.6rem;border-radius:6px;overflow:auto;";
    tech.append(summary, pre);
    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;gap:0.6rem;justify-content:flex-end;";
    const decline = document.createElement("button"); decline.type = "button"; decline.textContent = String(content.decline || "Cancel");
    const confirmButton = document.createElement("button"); confirmButton.type = "button"; confirmButton.textContent = String(content.confirm || "Confirm");
    for (const button of [decline, confirmButton]) button.style.cssText = "padding:0.5rem 0.95rem;border-radius:6px;cursor:pointer;";
    decline.addEventListener("click", () => dialog.close("decline"));
    confirmButton.addEventListener("click", () => dialog.close("confirm"));
    actions.append(decline, confirmButton);
    dialog.append(title, sentence, details, tech, actions);
    dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue === "confirm"); });
    document.body.append(dialog);
    dialog.showModal();
  }

}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
