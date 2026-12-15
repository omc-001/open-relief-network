import { App } from "./script.js";

export class AssistantMount {
  static GREETING = "I coordinate live shelter capacity from ShelterGrid and medical stock from MedDispatch, and log unified relief cases with your approval.";

  static DIALOGS = {
    log_case: {
      title: "Log Coordinated Relief Case?",
      sentence: "This records an active relief case on the ReliefCoord Hub.",
      confirm: "Log Relief Case",
      decline: "Don't Log",
    },
  };

  static async start() {
    const siteBase = new URL("./", import.meta.url).href;
    const { boot } = await import("./runtime/index.js");
    const booted = await boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
    });
    AssistantMount.engine = booted.engine;
    AssistantMount.defaultReview = booted.engine.onActionConfirm;
    booted.engine.onActionConfirm = AssistantMount.review;
    AssistantMount.defaultConsent = booted.engine.onConsent;
    booted.engine.onConsent = AssistantMount.consent;
    return booted.engine;
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    if (items.length === 1 && items[0].origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const a = items[0].arguments || {};
      const content = {
        ...AssistantMount.DIALOGS[items[0].action],
        details: {
          "Family / Resident": a.family_name || "",
          "Matched Shelter": a.shelter_name || "",
          "Medical Items": a.medical_items || "None",
          "Priority": (a.priority || "high").toUpperCase(),
        },
        exact: `${items[0].action} on ${items[0].origin}\n${JSON.stringify(a, null, 2)}`,
      };
      const ok = await new Promise((resolve) => AssistantMount.openDialog(content, resolve));
      AssistantMount.keepFocusInChat();
      return ok;
    }
    const ok = await AssistantMount.defaultReview(items);
    AssistantMount.keepFocusInChat();
    return ok;
  }

  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card?.querySelector(".ns-consent-title");
    if (title) {
      card.setAttribute("role", "group");
      card.setAttribute("aria-label", title.textContent);
      title.tabIndex = -1;
      title.focus();
    }
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.style.cssText = "border:1px solid #cbd5e1;border-radius:12px;padding:1.4rem;max-width:460px;box-shadow:0 20px 40px rgba(15,23,42,0.2);";
    dialog.innerHTML = `
      <h2 style="margin:0 0 0.4rem;font-size:1.15rem;">${content.title}</h2>
      <p style="margin:0 0 0.9rem;color:#475569;font-size:0.92rem;">${content.sentence}</p>
      <dl style="display:grid;grid-template-columns:auto 1fr;gap:0.35rem 0.75rem;background:#f8fafc;padding:0.8rem;border-radius:8px;font-size:0.9rem;margin:0 0 0.9rem;">
        ${Object.entries(content.details).map(([k, v]) => `<dt style="font-weight:600;color:#334155;">${k}:</dt><dd style="margin:0;color:#0f172a;">${v}</dd>`).join("")}
      </dl>
      <details style="margin-bottom:1rem;font-size:0.82rem;"><summary style="cursor:pointer;color:#64748b;">Technical details</summary><pre style="background:#0f172a;color:#e2e8f0;padding:0.6rem;border-radius:6px;overflow:auto;">${content.exact}</pre></details>
      <div style="display:flex;gap:0.6rem;justify-content:flex-end;">
        <button id="dlg-no" type="button" style="padding:0.5rem 0.95rem;border:1px solid #cbd5e1;background:#fff;border-radius:6px;cursor:pointer;">${content.decline}</button>
        <button id="dlg-yes" type="button" style="padding:0.5rem 0.95rem;border:none;background:#1d4ed8;color:#fff;font-weight:600;border-radius:6px;cursor:pointer;">${content.confirm}</button>
      </div>
    `;
    dialog.querySelector("#dlg-yes").addEventListener("click", () => dialog.close("confirm"));
    dialog.querySelector("#dlg-no").addEventListener("click", () => dialog.close("decline"));
    dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue === "confirm"); });
    document.body.append(dialog);
    dialog.showModal();
  }

  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
