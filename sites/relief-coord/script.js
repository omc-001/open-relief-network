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
    const saved = JSON.parse(localStorage.getItem("open_relief_relief_coord_v1") || "null");
    this.cases = saved?.cases || structuredClone(INITIAL_CASES);
    this.version = saved?.version || 1;
    this.save();
  }

  save() {
    localStorage.setItem(
      "open_relief_relief_coord_v1",
      JSON.stringify({ cases: this.cases, version: this.version })
    );
  }

  resetDemo() {
    localStorage.removeItem("open_relief_relief_coord_v1");
    this.cases = structuredClone(INITIAL_CASES);
    this.version = 1;
    this.save();
    this.render();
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

  logCase({ family_name, shelter_name, medical_items = "None", priority = "high", notes = "" }) {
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
      case_id: `RC-${String(3000 + this.cases.length + 1)}`,
      family_name: cleanFamily,
      shelter_name: cleanShelter,
      medical_items: String(medical_items || "None").trim() || "None",
      priority: ["critical", "high", "standard"].includes(priority) ? priority : "high",
      notes: String(notes || "").trim(),
      created_at: new Date().toISOString(),
    };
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
        badge.textContent = `âœ“ Manifest & CORS OK (${toolsCount} actions)`;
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

    statsEl.innerHTML = `
      <div class="stat-pill">2 Linked Partner Nodes</div>
      <div class="stat-pill">${this.cases.length} Active Relief Cases</div>
      <div class="stat-pill">Consent-Gated Cross-Site Linking</div>
    `;

    listEl.innerHTML = this.cases
      .map((c) => {
        const p = ["critical", "high", "standard"].includes(c.priority) ? c.priority : "high";
        return `<li>
          <span class="prio-pill prio-${p}">${p.toUpperCase()}</span>
          <strong>${c.case_id}</strong> â€” <strong>${c.family_name}</strong> â†’ ${c.shelter_name}
          Â· Medical: ${c.medical_items}${c.notes ? ` <span class="muted-small">(${c.notes})</span>` : ""}
        </li>`;
      })
      .join("");
  }

  bindUI() {
    const form = document.getElementById("case-form");
    const feedback = document.getElementById("form-feedback");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const result = this.logCase({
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

    document.getElementById("reset-demo-btn")?.addEventListener("click", () => {
      this.resetDemo();
      if (feedback) {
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
    this.checkPartners();
  }
}

export const App = { page: new ReliefCoordPage() };

if (typeof document !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => App.page.bindUI());
}
