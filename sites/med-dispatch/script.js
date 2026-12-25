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
    notes: "Oral rehydration packets and purification tablets.",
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
    this.reload();
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (event) => {
        if (event.key === "open_relief_med_dispatch_v1" || event.key === null) {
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
      raw = localStorage.getItem("open_relief_med_dispatch_v1");
    } catch (error) {
      if (requireStorage) throw error;
    }
    try {
      saved = JSON.parse(raw || "null");
    } catch {
      if (requireStorage) throw new Error("Stored data is unreadable.");
    }
    this.supplies = Array.isArray(saved?.supplies) ? saved.supplies : structuredClone(INITIAL_SUPPLIES);
    this.dispatches = Array.isArray(saved?.dispatches) ? saved.dispatches : [];
    this.slipReplies = saved?.slip_replies || {};
    this.version = Number.isInteger(saved?.version) && saved.version > 0 ? saved.version : 1;
    this.updatedAt = saved?.updated_at || "2026-12-25T09:05:46.631Z";
  }

  async update(args, operation) {
    if (!globalThis.navigator?.locks?.request) {
      return { ok: false, status: "unknown", reason: "Browser storage locking is unavailable. No write was attempted." };
    }
    try {
      return await navigator.locks.request("open_relief_med_dispatch_v1", async () => {
        this.reload(true);
        const key = args?.idempotency_key;
        if (typeof key === "string" && key) {
          const existing = this.dispatches.find((record) => record.idempotency_key === key);
          if (existing) return { ok: true, dispatch: existing };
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
      "open_relief_med_dispatch_v1",
      JSON.stringify({ supplies: this.supplies, dispatches: this.dispatches, version: this.version, updated_at: (this.updatedAt = new Date().toISOString()), slip_replies: this.slipReplies })
    );
  }

  async resetDemo() {
    if (!globalThis.navigator?.locks?.request) return false;
    try {
      await navigator.locks.request("open_relief_med_dispatch_v1", () => {
    this.supplies = structuredClone(INITIAL_SUPPLIES);
    this.dispatches = [];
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

  itemIds() {
    return this.supplies.map((i) => i.id);
  }

  getState() {
    return {
      site: "MedDispatch",
      version: this.version,
      updated_at: this.updatedAt,
      total_units_in_stock: this.supplies.reduce((sum, i) => sum + i.stock, 0),
      supplies: structuredClone(this.supplies),
      dispatches: structuredClone(this.dispatches),
    };
  }

  dispatchKit(args) {
    return this.update(args, () => this.dispatchKitUnlocked(args));
  }

  dispatchKitUnlocked({ item_id, quantity, destination, recipient_name , idempotency_key: argsKey }) {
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
    const code = `MD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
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
    record.status = "held";
    if (typeof argsKey === "string" && argsKey) record.idempotency_key = argsKey;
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
    const totalStock = this.supplies.reduce((sum, i) => sum + Number(i.stock || 0), 0);
    statsEl?.replaceChildren();
    for (const label of [`${this.supplies.length} Supply Types`, `${totalStock} Units Ready`, `${this.dispatches.length} Demo Requests`]) {
      const item = document.createElement("div"); item.className = "stat-pill"; item.textContent = label; statsEl?.append(item);
    }
    listEl.replaceChildren();
    const age = Math.max(0, Math.floor((Date.now() - Date.parse(this.updatedAt)) / 60000));
    const stale = !Number.isFinite(Date.parse(this.updatedAt)) || Date.now() - Date.parse(this.updatedAt) > 900000;
    for (const i of this.supplies.filter(item => (!onlyCold || item.cold_chain) && (!onlyInStock || item.stock > 0))) {
      const card = document.createElement("article"); card.className = "card item-card";
      const title = document.createElement("h3"); title.textContent = String(i.name || "");
      const meta = document.createElement("p"); meta.className = "item-meta"; meta.textContent = `${i.category || ""} · ${i.notes || ""}`;
      const row = document.createElement("div"); row.className = "stock-row";
      const stock = document.createElement("span"); stock.className = "stock-open" + (i.stock < 10 ? " stock-low" : ""); stock.textContent = `${i.stock} in stock`;
      const eta = document.createElement("span"); eta.className = "item-meta"; eta.textContent = `Courier ETA: ~${i.eta_minutes} min`;
      const ageNode = document.createElement("small"); ageNode.className = "feed-age" + (stale ? " stale" : ""); ageNode.textContent = `As of ${Number.isFinite(age) ? age : "unknown"} min ago`;
      row.append(stock, eta, ageNode);
      const bar = document.createElement("div"); bar.className = "capacity-bar";
      const fill = document.createElement("div"); fill.className = "capacity-fill";
      fill.style.width = `${Math.max(5, Math.min(100, Math.round((i.stock / (i.max_stock || 30)) * 100)))}%`;
      fill.style.backgroundColor = i.stock < 10 ? "#d97706" : "#be123c"; bar.append(fill);
      const tags = document.createElement("div"); tags.className = "tags";
      const category = document.createElement("span"); category.className = "tag"; category.textContent = String(i.category || ""); tags.append(category);
      if (i.cold_chain) { const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = "Cold-Chain 2–8°C"; tags.append(tag); }
      card.append(title, meta, row, bar, tags); listEl.append(card);
    }
    if (selectEl) {
      const prev = selectEl.value; selectEl.replaceChildren();
      for (const i of this.supplies) { const option = document.createElement("option"); option.value = String(i.id); option.textContent = `${i.name} (${i.stock} left)`; selectEl.append(option); }
      if (prev) selectEl.value = prev;
    }
    if (dispSection && dispList) {
      dispSection.hidden = this.dispatches.length === 0; dispList.replaceChildren();
      for (const d of this.dispatches) { const li = document.createElement("li"); li.textContent = `${d.dispatch_code} — ${d.quantity}× ${d.item_name} → ${d.destination} (for ${d.recipient_name}, ETA ~${d.eta_minutes} min)`; dispList.append(li); }
    }
  }

  bindUI() {
    ["filter-cold", "filter-instock"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", () => this.render());
    });

    const form = document.getElementById("dispatch-form");
    const feedback = document.getElementById("form-feedback");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const result = await this.dispatchKit({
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

    document.getElementById("reset-demo-btn")?.addEventListener("click", async () => {
      const reset = await this.resetDemo();
      if (feedback) {
        if (!reset) {
          feedback.className = "feedback error";
          feedback.textContent = "Reset could not be confirmed. Reload and check the records.";
          return;
        }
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
