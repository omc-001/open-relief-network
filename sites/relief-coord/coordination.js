import { encode, validateSlip, validateReply } from "./shared/slips.js";

const key = "relief_coord_slips_v1";
export async function catalogs(offline = false) {
  const load = async (name, url) => {
    if (!offline) {
      try {
        const response = await fetch(url, { cache: "no-cache" });
        if (response.ok) return await response.json();
      } catch { /* Use the bundled snapshot. */ }
    }
    const response = await fetch(`./${name}-feed.json`);
    if (!response.ok) throw new Error("Catalog snapshot unavailable.");
    return response.json();
  };
  const [shelter, medical] = await Promise.all([
    load("shelter-grid", "https://open-shelter-grid.netlify.app/feed.json"),
    load("med-dispatch", "https://open-med-dispatch.netlify.app/feed.json")
  ]);
  return { shelter, medical };
}

export function matchShelters(need, shelters) {
  return shelters.map(s => {
    const checks = [
      [Number.isFinite(s.available_beds) ? s.available_beds >= need.n : null, "capacity"],
      ...(need.w ? [[typeof s.wheelchair_accessible === "boolean" ? s.wheelchair_accessible : null, "wheelchair access"]] : []),
      ...((need.p || need.c) ? [[typeof s.backup_power === "boolean" ? s.backup_power : null, need.c ? "backup power for cold-chain/oxygen" : "backup power"]] : [])
    ];
    const reasons = checks.map(([pass, label]) => `${label}: ${pass === null ? "not confirmed" : pass ? "pass" : "fail"}`);
    return { shelter: s, matched: checks.every(([pass]) => pass === true), reasons };
  });
}

function read() {
  try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; }
}
export function slipStatus(id) {
  const slip = read().find(s => s.slip_id === id) || null;
  if (slip?.status === "requested" && Date.parse(slip.expires_at) <= Date.now()) return { ...slip, status: "expired" };
  return slip;
}
export async function createSlip(need) {
  need = { ...need, n: need.n ?? need.headcount, w: need.w ?? need.wheelchair,
    p: need.p ?? need.backup_power, c: need.c ?? need.cold_chain };
  const slip = validateSlip({ v: 1, slip_id: `RS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    headcount: need.n, wheelchair: !!need.w, backup_power: !!need.p, cold_chain: !!need.c,
    requested_items: need.items || "", requested_shelter: need.shelter || "",
    expires_at: new Date(Date.now() + 3600000).toISOString(), status: "requested" });
  if (!navigator.locks) throw new Error("Storage locking unavailable.");
  await navigator.locks.request(key, () => {
    const records = read();
    records.unshift({ ...slip, replies: {} });
    localStorage.setItem(key, JSON.stringify(records));
  });
  return slip;
}
export async function importReply(code) {
  const { decode } = await import("./shared/slips.js");
  let payload = String(code || "").trim();
  if (payload.includes("#reply=")) payload = payload.slice(payload.indexOf("#reply=") + 7);
  else if (payload.startsWith("#reply=")) payload = payload.slice(7);
  payload = payload.split(/[?&]/, 1)[0];
  try { payload = decodeURIComponent(payload); } catch { /* Keep raw code for validation. */ }
  const reply = validateReply(decode(payload));
  if (!navigator.locks) throw new Error("Storage locking unavailable.");
  return navigator.locks.request(key, () => {
    const records = read(), slip = records.find(s => s.slip_id === reply.slip_id);
    if (!slip) throw new Error("Slip not found on this device.");
    if (Date.parse(slip.expires_at) <= Date.now()) {
      slip.status = "expired";
      localStorage.setItem(key, JSON.stringify(records));
      throw new Error("Slip expired. Its status is expired.");
    }
    const previous = slip.replies[reply.node];
    if (previous && previous !== reply.status) throw new Error("A different reply was already recorded.");
    slip.replies[reply.node] = reply.status;
    slip.status = reply.status;
    localStorage.setItem(key, JSON.stringify(records));
    return slip;
  });
}
export function slipCode(slip) { return encode(slip); }

