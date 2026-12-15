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
    backup_power: true,
    phone: "+1 (415) 890-4191",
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
    phone: "+1 (415) 890-4192",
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
    phone: "+1 (415) 890-4193",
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
    phone: "+1 (415) 890-4194",
  },
];

class ShelterGridPage {
  constructor() {
    const saved = JSON.parse(localStorage.getItem("open_relief_shelter_grid_v1") || "null");
    this.shelters = saved?.shelters || structuredClone(INITIAL_SHELTERS);
    this.reservations = saved?.reservations || [];
    this.version = saved?.version || 1;
    this.save();
  }

  save() {
    localStorage.setItem(
      "open_relief_shelter_grid_v1",
      JSON.stringify({ shelters: this.shelters, reservations: this.reservations, version: this.version })
    );
  }

  resetDemo() {
    localStorage.removeItem("open_relief_shelter_grid_v1");
    this.shelters = structuredClone(INITIAL_SHELTERS);
    this.reservations = [];
    this.version = 1;
    this.save();
    this.render();
  }

  shelterIds() {
    return this.shelters.map((s) => s.id);
  }

  getState() {
    return {
      site: "ShelterGrid",
      version: this.version,
      updated_at: new Date().toISOString(),
      total_open_beds: this.shelters.reduce((sum, s) => sum + s.available_beds, 0),
      shelters: structuredClone(this.shelters),
      reservations: structuredClone(this.reservations),
    };
  }

  reserveBeds({ shelter_id, beds, guest_name, special_needs = "" }) {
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
    const code = `SG-${String(1000 + this.reservations.length + 1)}`;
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

    const totalOpen = this.shelters.reduce((sum, s) => sum + s.available_beds, 0);
    statsEl.innerHTML = `
      <div class="stat-pill">${this.shelters.length} Active Shelters</div>
      <div class="stat-pill">${totalOpen} Open Beds</div>
      <div class="stat-pill">${this.reservations.length} Confirmed Reservations</div>
    `;

    const filtered = this.shelters.filter((s) => {
      if (reqWheelchair && !s.wheelchair_accessible) return false;
      if (reqFamily && !s.family_zone) return false;
      if (reqPower && !s.backup_power) return false;
      return true;
    });

    listEl.innerHTML = filtered
      .map((s) => {
        const pct = Math.max(4, Math.min(100, Math.round((s.available_beds / s.total_beds) * 100)));
        const barColor = s.available_beds < 10 ? "#dc2626" : s.available_beds < 25 ? "#d97706" : "#0f766e";
        const tags = [
          s.wheelchair_accessible ? "Wheelchair" : null,
          s.family_zone ? "Family Zone" : null,
          s.pets_allowed ? "Pets OK" : null,
          s.backup_power ? "Backup Power" : null,
        ].filter(Boolean);
        return `
          <article class="card shelter-card">
            <h3>${s.name}</h3>
            <p class="shelter-meta">${s.zone} · ${s.address} · ${s.phone}</p>
            <div class="beds-row">
              <span class="beds-open ${s.available_beds < 10 ? "beds-low" : ""}">${s.available_beds} open</span>
              <span class="shelter-meta">of ${s.total_beds} total beds (${pct}%)</span>
            </div>
            <div style="height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin:0.45rem 0 0.7rem;">
              <div style="width:${pct}%;height:100%;background:${barColor};"></div>
            </div>
            <div class="tags">${tags.map((t) => `<span class="tag">${t}</span>`).join("")}</div>
          </article>
        `;
      })
      .join("");

    const prevSelected = selectEl.value;
    selectEl.innerHTML = this.shelters
      .map((s) => `<option value="${s.id}">${s.name} (${s.available_beds} open)</option>`)
      .join("");
    if (prevSelected) selectEl.value = prevSelected;

    resSection.hidden = this.reservations.length === 0;
    if (this.reservations.length > 0) {
      resList.innerHTML = this.reservations
        .map(
          (r) =>
            `<li><strong>${r.reservation_code}</strong> — ${r.beds} bed(s) at <strong>${r.shelter_name}</strong> for ${r.guest_name}${r.special_needs ? ` (${r.special_needs})` : ""}</li>`
        )
        .join("");
    }
  }

  bindUI() {
    ["filter-wheelchair", "filter-family", "filter-power"].forEach((id) => {
      document.getElementById(id)?.addEventListener("change", () => this.render());
    });

    const form = document.getElementById("reserve-form");
    const feedback = document.getElementById("form-feedback");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const result = this.reserveBeds({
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

    document.getElementById("reset-demo-btn")?.addEventListener("click", () => {
      this.resetDemo();
      if (feedback) {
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
