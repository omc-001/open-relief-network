const PARTNERS = [
  {
    id: "shelter-grid",
    name: "ShelterGrid Emergency Directory",
    role: "Emergency shelter beds and accessibility",
    url: "https://open-shelter-grid.netlify.app/",
  },
  {
    id: "med-dispatch",
    name: "MedDispatch Emergency Supplies",
    role: "Critical medical supply inventory and courier dispatch",
    url: "https://open-med-dispatch.netlify.app/",
  },
];

const INITIAL_CASES = [
  {
    case_id: "RC-3001",
    family_name: "Deshmukh Family (3)",
    shelter_name: "Riverview High School Gym",
    medical_items: "1x ORS & Electrolyte Hydration Box",
    priority: "standard",
    notes: "Pets allowed, backup power confirmed.",
    created_at: new Date().toISOString(),
  },
];

class ReliefCoordPage {
  constructor() {
    this.reload();
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (event) => {
        if (event.key === "open_relief_relief_coord_v1" || event.key === null) {
          this.reload();
          this.render();
        }
      });
    }
  }

  reload(requireStorage = false) {
    let saved = null;
    let raw = null;
    try {
      raw = localStorage.getItem("open_relief_relief_coord_v1");
    } catch (error) {
      if (requireStorage) throw error;
    }
    try {
      saved = JSON.parse(raw || "null");
    } catch {
      if (requireStorage) throw new Error("Stored data is unreadable.");
    }
    this.cases = Array.isArray(saved?.cases) ? saved.cases : structuredClone(INITIAL_CASES);
    this.version = Number.isInteger(saved?.version) && saved.version > 0 ? saved.version : 1;
  }

  async update(args, operation) {
    if (!globalThis.navigator?.locks?.request) {
      return { ok: false, status: "unknown", reason: "Browser storage locking is unavailable. No write was attempted." };
    }
    try {
      return await navigator.locks.request("open_relief_relief_coord_v1", async () => {
        this.reload(true);
        const key = args?.idempotency_key;
        if (typeof key === "string" && key) {
          const existing = this.cases.find((record) => record.idempotency_key === key);
          if (existing) return { ok: true, relief_case: existing };
        }
        return operation();
      });
    } catch {
      this.reload();
      return { ok: false, status: "unknown", reason: "Write outcome could not be confirmed. Check the current records before trying again." };
    }
  }

  save() {
    localStorage.setItem(
      "open_relief_relief_coord_v1",
      JSON.stringify({ cases: this.cases, version: this.version })
    );
  }

  async resetDemo() {
    if (!globalThis.navigator?.locks?.request) return false;
    try {
      await navigator.locks.request("open_relief_relief_coord_v1", () => {
    this.cases = structuredClone(INITIAL_CASES);
    this.version = 1;
    this.save();
    this.render();
      });
      return true;
    } catch {
      this.reload();
      this.render();
      return false;
    }
  }

  getState() {
    return {
      site: "ReliefCoord",
      version: this.version,
      updated_at: new Date().toISOString(),
      partners: structuredClone(PARTNERS),
      active_cases: structuredClone(this.cases),
    };
  }

  logCase(args) {
    return this.update(args, () => this.logCaseUnlocked(args));
  }

  logCaseUnlocked({ family_name, shelter_name, medical_items = "None", priority = "high", notes = "" , idempotency_key: argsKey }) {
    const cleanFamily = String(family_name || "").trim();
    const cleanShelter = String(shelter_name || "").trim();
    if (!cleanFamily) {
      return { ok: false, field: "family_name", reason: "Family or resident name is required." };
    }
    if (!cleanShelter) {
      return { ok: false, field: "shelter_name", reason: "Matched shelter name is required." };
    }

    this.version += 1;
    const record = {
      case_id: `RC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      family_name: cleanFamily,
      shelter_name: cleanShelter,
      medical_items: String(medical_items || "None").trim() || "None",
      priority: ["critical", "high", "standard"].includes(priority) ? priority : "high",
      notes: String(notes || "").trim(),
      created_at: new Date().toISOString(),
    };
    record.status = "held";
    if (typeof argsKey === "string" && argsKey) record.idempotency_key = argsKey;
    this.cases.unshift(record);
    this.save();
    this.render();
    return { ok: true, relief_case: record };
  }

  async checkPartners() {
    for (const partner of PARTNERS) {
      const badge = document.getElementById(`status-${partner.id}`);
      const link = document.getElementById(`link-${partner.id}`);
      if (link) link.href = partner.url;
      if (!badge) continue;
      try {
        const res = await fetch(new URL("agent-manifest.json", partner.url).href);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const manifest = await res.json();
        const toolsCount = manifest?.actions?.agentTools?.length || 0;
        badge.className = "ping-badge online";
        badge.textContent = `✓ Manifest & CORS OK (${toolsCount} actions)`;
      } catch {
        badge.className = "ping-badge offline";
        badge.textContent = "Offline / CORS Blocked";
      }
    }
  }

  render() {
    const statsEl = document.getElementById("summary-stats");
    const listEl = document.getElementById("case-list");
    if (!statsEl || !listEl) return;
    statsEl.replaceChildren();
    for (const label of ["2 Linked Partner Nodes", `${this.cases.length} Active Relief Cases`, "Consent-Gated Cross-Site Linking"]) {
      const item = document.createElement("div"); item.className = "stat-pill"; item.textContent = label; statsEl.append(item);
    }
    listEl.replaceChildren();
    for (const c of this.cases) {
      const row = document.createElement("li");
      const priority = document.createElement("span");
      const p = ["critical", "high", "standard"].includes(c.priority) ? c.priority : "high";
      priority.className = `prio-pill prio-${p}`; priority.textContent = p.toUpperCase();
      const id = document.createElement("strong"); id.textContent = String(c.case_id || "");
      const family = document.createElement("strong"); family.textContent = String(c.family_name || "");
      row.append(priority, document.createTextNode(" "), id, document.createTextNode(" — "), family,
        document.createTextNode(` → ${c.shelter_name || ""} · Medical: ${c.medical_items || "None"}`));
      if (c.notes) { const notes = document.createElement("span"); notes.className = "muted-small"; notes.textContent = ` (${c.notes})`; row.append(notes); }
      listEl.append(row);
    }
  }

  bindUI() {
    const form = document.getElementById("case-form");
    const feedback = document.getElementById("form-feedback");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const result = await this.logCase({
        family_name: document.getElementById("family-input").value,
        shelter_name: document.getElementById("shelter-input").value,
        medical_items: document.getElementById("meds-input").value,
        priority: document.getElementById("priority-select").value,
      });
      if (result.ok) {
        feedback.className = "feedback";
        feedback.textContent = `Logged! Case ${result.relief_case.case_id} for ${result.relief_case.family_name}.`;
        form.reset();
      } else {
        feedback.className = "feedback error";
        feedback.textContent = result.reason;
      }
    });

    document.getElementById("reset-demo-btn")?.addEventListener("click", async () => {
      const reset = await this.resetDemo();
      if (feedback) {
        if (!reset) {
          feedback.className = "feedback error";
          feedback.textContent = "Reset could not be confirmed. Reload and check the records.";
          return;
        }
        feedback.className = "feedback";
        feedback.textContent = "Demo relief cases reset to initial state.";
      }
    });

    document.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prompt = btn.getAttribute("data-prompt") || "";
        const input = document.querySelector("#ns-input");
        if (!input || input.disabled) {
          const settings = document.querySelector("details.assistant-settings");
          if (settings) settings.open = true;
          return;
        }
        input.value = prompt;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.focus();
        const sendBtn = document.querySelector('#agent-app [data-ns-slot="chat"] button[type="submit"], #ns-send');
        if (sendBtn && !sendBtn.disabled) sendBtn.click();
      });
    });

    this.render();
    document.getElementById("check-partners")?.addEventListener("click", () => this.checkPartners());
  }
}

export const App = { page: new ReliefCoordPage() };

if (typeof document !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => App.page.bindUI());
}
