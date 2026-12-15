const INITIAL_SUPPLIES = [
  {
    id: "insulin-cold-pack",
    name: "Insulin Cold-Chain Pack (72h)",
    category: "Endocrine / Critical",
    stock: 14,
    max_stock: 20,
    cold_chain: true,
    eta_minutes: 25,
    notes: "Insulated gel pack with 2°C–8°C temperature strip.",
  },
  {
    id: "portable-oxygen",
    name: "Portable Oxygen Concentrator Kit",
    category: "Respiratory",
    stock: 6,
    max_stock: 15,
    cold_chain: false,
    eta_minutes: 30,
    notes: "Includes 2 nasal cannulas and 8-hour battery pack.",
  },
  {
    id: "trauma-first-aid",
    name: "Field Trauma & First-Aid Kit",
    category: "Emergency Trauma",
    stock: 28,
    max_stock: 40,
    cold_chain: false,
    eta_minutes: 20,
    notes: "Bandages, antiseptic, tourniquet, splints, thermal blanket.",
  },
  {
    id: "ors-hydration-box",
    name: "ORS & Electrolyte Hydration Box (24x)",
    category: "Hydration",
    stock: 42,
    max_stock: 50,
    cold_chain: false,
    eta_minutes: 20,
    notes: "WHO-formula oral rehydration packets + purification tablets.",
  },
  {
    id: "asthma-inhaler-pack",
    name: "Albuterol Rescue Inhaler Pack",
    category: "Respiratory",
    stock: 9,
    max_stock: 20,
    cold_chain: false,
    eta_minutes: 25,
    notes: "2 metered-dose inhalers + pediatric/adult spacer.",
  },
];

class MedDispatchPage {
  constructor() {
    const saved = JSON.parse(localStorage.getItem("open_relief_med_dispatch_v1") || "null");
    this.supplies = saved?.supplies || structuredClone(INITIAL_SUPPLIES);
    this.dispatches = saved?.dispatches || [];
    this.version = saved?.version || 1;
    this.save();
  }

  save() {
    localStorage.setItem(
      "open_relief_med_dispatch_v1",
      JSON.stringify({ supplies: this.supplies, dispatches: this.dispatches, version: this.version })
    );
  }

  resetDemo() {
    localStorage.removeItem("open_relief_med_dispatch_v1");
    this.supplies = structuredClone(INITIAL_SUPPLIES);
    this.dispatches = [];
    this.version = 1;
    this.save();
    this.render();
  }

  itemIds() {
    return this.supplies.map((i) => i.id);
  }

  getState() {
    return {
      site: "MedDispatch",
      version: this.version,
      updated_at: new Date().toISOString(),
      total_units_in_stock: this.supplies.reduce((sum, i) => sum + i.stock, 0),
      supplies: structuredClone(this.supplies),
      dispatches: structuredClone(this.dispatches),
    };
  }

  dispatchKit({ item_id, quantity, destination, recipient_name }) {
    const item = this.supplies.find((i) => i.id === item_id);
    if (!item) {
      return { ok: false, field: "item_id", reason: `Unknown item_id: ${item_id}` };
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      return { ok: false, field: "quantity", reason: "Quantity must be an integer between 1 and 20." };
    }
    if (qty > item.stock) {
      return {
        ok: false,
        field: "quantity",
        reason: `${item.name} only has ${item.stock} unit(s) in stock.`,
      };
    }
    const cleanDest = String(destination || "").trim();
    if (!cleanDest) {
      return { ok: false, field: "destination", reason: "Destination shelter or address is required." };
    }
    const cleanRecipient = String(recipient_name || "").trim();
    if (!cleanRecipient) {
      return { ok: false, field: "recipient_name", reason: "Recipient name is required." };
    }

    item.stock -= qty;
    this.version += 1;
    const code = `MD-${String(2000 + this.dispatches.length + 1)}`;
    const record = {
      dispatch_code: code,
      item_id: item.id,
      item_name: item.name,
      quantity: qty,
      destination: cleanDest,
      recipient_name: cleanRecipient,
      eta_minutes: item.eta_minutes,
      cold_chain: item.cold_chain,
      created_at: new Date().toISOString(),
    };
    this.dispatches.unshift(record);
    this.save();
    this.render();
    return { ok: true, dispatch: record, remaining_stock: item.stock };
  }

  render() {
    const listEl = document.getElementById("supply-list");
    const statsEl = document.getElementById("summary-stats");
    const selectEl = document.getElementById("item-select");
    const dispSection = document.getElementById("dispatches-section");
    const dispList = document.getElementById("dispatch-list");
    if (!listEl) return;

    const onlyCold = document.getElementById("filter-cold")?.checked;
    const onlyInStock = document.getElementById("filter-instock")?.checked;

    const totalStock = this.supplies.reduce((sum, i) => sum + i.stock, 0);
    statsEl.innerHTML = `
      <div class="stat-pill">${this.supplies.length} Supply Types</div>
      <div class="stat-pill">${totalStock} Units Ready</div>
      <div class="stat-pill">${this.dispatches.length} Active Dispatches</div>
    `;

    const filtered = this.supplies.filter((i) => {
      if (onlyCold && !i.cold_chain) return false;
      if (onlyInStock && i.stock <= 0) return false;
      return true;
    });

    listEl.innerHTML = filtered
      .map((i) => {
        const cap = i.max_stock || 30;
        const pct = Math.max(5, Math.min(100, Math.round((i.stock / cap) * 100)));
        const barColor = i.stock < 10 ? "#d97706" : "#be123c";
        return `
          <article class="card item-card">
            <h3>${i.name}</h3>
            <p class="item-meta">${i.category} · ${i.notes}</p>
            <div class="stock-row">
              <span class="stock-open ${i.stock < 10 ? "stock-low" : ""}">${i.stock} in stock</span>
              <span class="item-meta">Courier ETA: ~${i.eta_minutes} min</span>
            </div>
            <div style="height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin:0.45rem 0 0.7rem;">
              <div style="width:${pct}%;height:100%;background:${barColor};"></div>
            </div>
            <div class="tags">
              <span class="tag">${i.category}</span>
              ${i.cold_chain ? `<span class="tag">Cold-Chain 2–8°C</span>` : ""}
            </div>
          </article>
        `;
      })
      .join("");

    const prevSelected = selectEl.value;
    selectEl.innerHTML = this.supplies
      .map((i) => `<option value="${i.id}">${i.name} (${i.stock} left)</option>`)
      .join("");
    if (prevSelected) selectEl.value = prevSelected;

    dispSection.hidden = this.dispatches.length === 0;
    if (this.dispatches.length > 0) {
      dispList.innerHTML = this.dispatches
        .map(
          (d) =>
            `<li><strong>${d.dispatch_code}</strong> — ${d.quantity}× <strong>${d.item_name}</strong> → ${d.destination} (for ${d.recipient_name}, ETA ~${d.eta_minutes} min)</li>`
        )
        .join("");
    }
  }

  bindUI() {
    ["filter-cold", "filter-instock"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", () => this.render());
    });

    const form = document.getElementById("dispatch-form");
    const feedback = document.getElementById("form-feedback");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const result = this.dispatchKit({
        item_id: document.getElementById("item-select").value,
        quantity: Number(document.getElementById("qty-input").value),
        destination: document.getElementById("dest-input").value,
        recipient_name: document.getElementById("recipient-input").value,
      });
      if (result.ok) {
        feedback.className = "feedback";
        feedback.textContent = `Dispatched! Code ${result.dispatch.dispatch_code} — ${result.dispatch.quantity}× ${result.dispatch.item_name} to ${result.dispatch.destination} (ETA ~${result.dispatch.eta_minutes} min).`;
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
        feedback.textContent = "Demo medical inventory and dispatches reset.";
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
  }
}

export const App = { page: new MedDispatchPage() };

if (typeof document !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => App.page.bindUI());
}
