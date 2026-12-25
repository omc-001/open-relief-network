const INITIAL_SHELTERS = [
  {
    id: "civic-hall",
    name: "Civic Hall Emergency Shelter",
    zone: "North District",
    address: "140 Market Square, North District",
    total_beds: 60,
    available_beds: 18,
    wheelchair_accessible: true,
    family_zone: true,
    pets_allowed: false,
    backup_power: false,
    phone: "555-0101",
  },
  {
    id: "riverview-gym",
    name: "Riverview High School Gym",
    zone: "East Riverside",
    address: "22 Riverbank Road, East Riverside",
    total_beds: 80,
    available_beds: 34,
    wheelchair_accessible: true,
    family_zone: true,
    pets_allowed: true,
    backup_power: true,
    phone: "555-0102",
  },
  {
    id: "st-mary-center",
    name: "St. Mary Community Center",
    zone: "West Hill",
    address: "88 Cedar Avenue, West Hill",
    total_beds: 40,
    available_beds: 5,
    wheelchair_accessible: false,
    family_zone: true,
    pets_allowed: false,
    backup_power: false,
    phone: "555-0103",
  },
  {
    id: "metro-arena",
    name: "Metro Sports Arena Annex",
    zone: "Central Hub",
    address: "500 Stadium Way, Central Hub",
    total_beds: 120,
    available_beds: 47,
    wheelchair_accessible: true,
    family_zone: false,
    pets_allowed: true,
    backup_power: true,
    phone: "555-0104",
  },
];

class ShelterGridPage {
  constructor() {
    this.reload();
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (event) => {
        if (event.key === "open_relief_shelter_grid_v1" || event.key === null) {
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
      raw = localStorage.getItem("open_relief_shelter_grid_v1");
    } catch (error) {
      if (requireStorage) throw error;
    }
    try {
      saved = JSON.parse(raw || "null");
    } catch {
      if (requireStorage) throw new Error("Stored data is unreadable.");
    }
    this.shelters = Array.isArray(saved?.shelters) ? saved.shelters : structuredClone(INITIAL_SHELTERS);
    this.reservations = Array.isArray(saved?.reservations) ? saved.reservations : [];
    this.slipReplies = saved?.slip_replies || {};
    this.version = Number.isInteger(saved?.version) && saved.version > 0 ? saved.version : 1;
    this.updatedAt = saved?.updated_at || "2026-12-25T09:05:46.627Z";
  }

  async update(args, operation) {
    if (!globalThis.navigator?.locks?.request) {
      return { ok: false, status: "unknown", reason: "Browser storage locking is unavailable. No write was attempted." };
    }
    try {
      return await navigator.locks.request("open_relief_shelter_grid_v1", async () => {
        this.reload(true);
        const key = args?.idempotency_key;
        if (typeof key === "string" && key) {
          const existing = this.reservations.find((record) => record.idempotency_key === key);
          if (existing) return { ok: true, reservation: existing };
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
      "open_relief_shelter_grid_v1",
      JSON.stringify({ shelters: this.shelters, reservations: this.reservations, version: this.version, updated_at: (this.updatedAt = new Date().toISOString()), slip_replies: this.slipReplies })
    );
  }

  async resetDemo() {
    if (!globalThis.navigator?.locks?.request) return false;
    try {
      await navigator.locks.request("open_relief_shelter_grid_v1", () => {
    this.shelters = structuredClone(INITIAL_SHELTERS);
    this.reservations = [];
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

  shelterIds() {
    return this.shelters.map((s) => s.id);
  }

  getState() {
    return {
      site: "ShelterGrid",
      version: this.version,
      updated_at: this.updatedAt,
      total_open_beds: this.shelters.reduce((sum, s) => sum + s.available_beds, 0),
      shelters: structuredClone(this.shelters),
      reservations: structuredClone(this.reservations),
    };
  }

  reserveBeds(args) {
    return this.update(args, () => this.reserveBedsUnlocked(args));
  }

  reserveBedsUnlocked({ shelter_id, beds, guest_name, special_needs = "" , idempotency_key: argsKey }) {
    const shelter = this.shelters.find((s) => s.id === shelter_id);
    if (!shelter) {
      return { ok: false, field: "shelter_id", reason: `Unknown shelter_id: ${shelter_id}` };
    }
    const count = Number(beds);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      return { ok: false, field: "beds", reason: "Beds must be an integer between 1 and 20." };
    }
    if (count > shelter.available_beds) {
      return {
        ok: false,
        field: "beds",
        reason: `${shelter.name} only has ${shelter.available_beds} beds available.`,
      };
    }
    const cleanName = String(guest_name || "").trim();
    if (!cleanName) {
      return { ok: false, field: "guest_name", reason: "Guest or family name is required." };
    }

    shelter.available_beds -= count;
    this.version += 1;
    const code = `SG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const record = {
      reservation_code: code,
      shelter_id: shelter.id,
      shelter_name: shelter.name,
      address: shelter.address,
      beds: count,
      guest_name: cleanName,
      special_needs: String(special_needs || "").trim(),
      created_at: new Date().toISOString(),
    };
    record.status = "held";
    if (typeof argsKey === "string" && argsKey) record.idempotency_key = argsKey;
    this.reservations.unshift(record);
    this.save();
    this.render();
    return { ok: true, reservation: record, remaining_beds: shelter.available_beds };
  }

  render() {
    const listEl = document.getElementById("shelter-list");
    const statsEl = document.getElementById("summary-stats");
    const selectEl = document.getElementById("shelter-select");
    const resSection = document.getElementById("reservations-section");
    const resList = document.getElementById("reservation-list");
    if (!listEl) return;
    const reqWheelchair = document.getElementById("filter-wheelchair")?.checked;
    const reqFamily = document.getElementById("filter-family")?.checked;
    const reqPower = document.getElementById("filter-power")?.checked;
    const totalOpen = this.shelters.reduce((sum, s) => sum + Number(s.available_beds || 0), 0);
    statsEl?.replaceChildren();
    for (const label of [`${this.shelters.length} Active Shelters`, `${totalOpen} Open Beds`, `${this.reservations.length} Confirmed Reservations`]) {
      const item = document.createElement("div"); item.className = "stat-pill"; item.textContent = label; statsEl?.append(item);
    }
    listEl.replaceChildren();
    const age = Math.max(0, Math.floor((Date.now() - Date.parse(this.updatedAt)) / 60000));
    const stale = !Number.isFinite(Date.parse(this.updatedAt)) || Date.now() - Date.parse(this.updatedAt) > 900000;
    for (const s of this.shelters.filter(item => (!reqWheelchair || item.wheelchair_accessible) && (!reqFamily || item.family_zone) && (!reqPower || item.backup_power))) {
      const card = document.createElement("article"); card.className = "card shelter-card";
      const title = document.createElement("h3"); title.textContent = String(s.name || "");
      const meta = document.createElement("p"); meta.className = "shelter-meta"; meta.textContent = `${s.zone || ""} · ${s.address || ""} · ${s.phone || ""}`;
      const row = document.createElement("div"); row.className = "beds-row";
      const open = document.createElement("span"); open.className = "beds-open" + (s.available_beds < 10 ? " beds-low" : ""); open.textContent = `${s.available_beds} open`;
      const total = document.createElement("span"); total.className = "shelter-meta"; total.textContent = `of ${s.total_beds} total beds (${Math.round((s.available_beds / s.total_beds) * 100)}%)`;
      const ageNode = document.createElement("small"); ageNode.className = "feed-age" + (stale ? " stale" : ""); ageNode.textContent = `As of ${Number.isFinite(age) ? age : "unknown"} min ago`;
      row.append(open, total, ageNode);
      const bar = document.createElement("div"); bar.className = "capacity-bar";
      const fill = document.createElement("div"); fill.className = "capacity-fill";
      fill.style.width = `${Math.max(4, Math.min(100, Math.round((s.available_beds / s.total_beds) * 100)))}%`;
      fill.style.backgroundColor = s.available_beds < 10 ? "#dc2626" : s.available_beds < 25 ? "#d97706" : "#0f766e";
      bar.append(fill);
      const tags = document.createElement("div"); tags.className = "tags";
      for (const [show, label] of [[s.wheelchair_accessible,"Wheelchair"],[s.family_zone,"Family Zone"],[s.pets_allowed,"Pets OK"],[s.backup_power,"Backup Power"]]) {
        if (!show) continue; const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = label; tags.append(tag);
      }
      card.append(title, meta, row, bar, tags); listEl.append(card);
    }
    if (selectEl) {
      const prev = selectEl.value; selectEl.replaceChildren();
      for (const s of this.shelters) { const option = document.createElement("option"); option.value = String(s.id); option.textContent = `${s.name} (${s.available_beds} open)`; selectEl.append(option); }
      if (prev) selectEl.value = prev;
    }
    if (resSection && resList) {
      resSection.hidden = this.reservations.length === 0; resList.replaceChildren();
      for (const r of this.reservations) { const li = document.createElement("li"); li.textContent = `${r.reservation_code} — ${r.beds} bed(s) at ${r.shelter_name} for ${r.guest_name}${r.special_needs ? ` (${r.special_needs})` : ""}`; resList.append(li); }
    }
  }

  bindUI() {
    ["filter-wheelchair", "filter-family", "filter-power"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", () => this.render());
    });

    const form = document.getElementById("reserve-form");
    const feedback = document.getElementById("form-feedback");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const result = await this.reserveBeds({
        shelter_id: document.getElementById("shelter-select").value,
        beds: Number(document.getElementById("beds-input").value),
        guest_name: document.getElementById("guest-input").value,
        special_needs: document.getElementById("needs-input").value,
      });
      if (result.ok) {
        feedback.className = "feedback";
        feedback.textContent = `Confirmed! Code ${result.reservation.reservation_code} — ${result.reservation.beds} bed(s) at ${result.reservation.shelter_name}.`;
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
        feedback.textContent = "Demo shelter capacity and reservations reset.";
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

export const App = { page: new ShelterGridPage() };

if (typeof document !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => App.page.bindUI());
}
