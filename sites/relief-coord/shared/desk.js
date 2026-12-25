import { decode, encode, validateSlip, qrInto } from "./slips.js";

const node = document.body.dataset.node;
const storageKey = node === "shelter" ? "open_relief_shelter_grid_v1" : "open_relief_med_dispatch_v1";
const el = id => document.getElementById(id);
let slip;
async function load() {
  try {
    slip = validateSlip(decode(location.hash.replace(/^#slip=/, "")));
    el("details").textContent = `${slip.slip_id} · ${slip.headcount} people · wheelchair: ${slip.wheelchair ? "yes" : "no"} · backup power: ${slip.backup_power || slip.cold_chain ? "required" : "no"} · items: ${slip.requested_items || "none"} · shelter: ${slip.requested_shelter || "any"}`;
    el("controls").hidden = false;
  } catch (error) { el("message").textContent = error.message; }
}
async function decide(status) {
  if (!slip) return;
  if (!navigator.locks) { el("message").textContent = "Storage locking unavailable."; return; }
  try {
    await navigator.locks.request(storageKey, async () => {
      let state = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (!state) {
        const response = await fetch("./feed.json");
        if (!response.ok) throw new Error("Could not load the initial catalog.");
        const feed = await response.json();
        state = node === "shelter"
          ? { shelters: feed.shelters, reservations: [], version: 1 }
          : { supplies: feed.supplies, dispatches: [], version: 1 };
      }
      const replies = state.slip_replies || {};
      if (Object.hasOwn(replies, slip.slip_id)) throw new Error("This slip has already been processed.");
      if (status === "held" && node === "shelter") {
        const s = state.shelters.find(x => x.name === slip.requested_shelter);
        if (!s || s.available_beds < slip.headcount || (slip.wheelchair && s.wheelchair_accessible !== true) ||
            ((slip.backup_power || slip.cold_chain) && s.backup_power !== true)) throw new Error("Shelter requirements are not met.");
        s.available_beds -= slip.headcount;
        (state.reservations ||= []).unshift({ reservation_code: slip.slip_id, shelter_id: s.id, shelter_name: s.name,
          address: s.address, beds: slip.headcount, guest_name: "Relief slip", status, created_at: new Date().toISOString() });
      }
      if (status === "held" && node === "medical") {
        const ids = [...new Set(slip.requested_items.split(",").map(x => x.trim()).filter(Boolean))];
        const items = ids.map(id => state.supplies.find(x => x.id === id));
        if (!items.length || items.some(x => !x || x.stock < slip.headcount)) throw new Error("Requested stock is unavailable.");
        for (const item of items) {
          item.stock -= slip.n;
          (state.dispatches ||= []).unshift({ dispatch_code: slip.slip_id, item_id: item.id, item_name: item.name,
            quantity: slip.headcount, destination: slip.requested_shelter || "Relief desk", recipient_name: "Relief slip",
            eta_minutes: item.eta_minutes, status, created_at: new Date().toISOString() });
        }
      }
      const reply = { v: 1, slip_id: slip.slip_id, node, status };
      state.slip_replies = { ...replies, [slip.slip_id]: reply };
      state.version = (state.version || 1) + 1;
      localStorage.setItem(storageKey, JSON.stringify(state));
      const code = encode(reply);
      el("reply-code").value = code;
      qrInto(el("qr"), code);
      el("reply").hidden = false;
      el("controls").hidden = true;
      el("message").textContent = `Local outcome · ${status}`;
    });
  } catch (error) { el("message").textContent = error.message || "Outcome unknown. Check local records."; }
}
el("accept").addEventListener("click", () => decide("held"));
el("decline").addEventListener("click", () => decide("declined"));
el("copy-reply").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(el("reply-code").value); el("message").textContent = "Reply code copied."; }
  catch { el("reply-code").select(); el("message").textContent = "Select and copy the reply code."; }
});
load();
