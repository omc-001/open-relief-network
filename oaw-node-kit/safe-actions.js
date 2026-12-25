// Reusable browser utilities for static nodes.
export const OUTCOME_STATES = Object.freeze(["requested", "held", "declined", "expired", "unknown"]);
export function text(parent, tag, value, className = "") {
  const node = document.createElement(tag);
  node.textContent = String(value ?? "");
  if (className) node.className = className;
  parent.append(node);
  return node;
}
export function publicShelterView(state) {
  return { version: state.version, updated_at: state.updated_at,
    shelters: (state.shelters || []).map(({ id,name,zone,address,total_beds,available_beds,wheelchair_accessible,backup_power,pets_allowed }) =>
      ({ id,name,zone,address,total_beds,available_beds,wheelchair_accessible,backup_power,pets_allowed })) };
}
export function publicSupplyView(state) {
  return { version: state.version, updated_at: state.updated_at,
    total_units_in_stock: (state.supplies || []).reduce((sum, item) => sum + Number(item.stock || 0), 0),
    supplies: (state.supplies || []).map(({ id,name,category,stock,max_stock,cold_chain,eta_minutes,notes }) =>
      ({ id,name,category,stock,max_stock,cold_chain,eta_minutes,notes })) };
}
export function stripPrivateFields(value) {
  if (Array.isArray(value)) return value.map(stripPrivateFields);
  if (!value || typeof value !== "object") return value;
  const privateKeys = new Set(["guest_name", "recipient_name", "family_name", "patient_name",
    "reservations", "dispatches", "active_cases", "phone", "email", "address"]);
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !privateKeys.has(key))
    .map(([key, item]) => [key, stripPrivateFields(item)]));
}
export async function lockedWrite(storageKey, mutate, idempotencyKey) {
  if (!navigator.locks?.request) return { status: "unknown", ok: false, reason: "Locking unavailable." };
  try {
    return await navigator.locks.request(storageKey, async () => {
      let state;
      try { state = JSON.parse(localStorage.getItem(storageKey) || "{}"); }
      catch { return { status: "unknown", ok: false, reason: "Stored state unreadable." }; }
      const rows = state.records || [];
      if (idempotencyKey) {
        const previous = rows.find(row => row.idempotency_key === idempotencyKey);
        if (previous) return { status: OUTCOME_STATES.includes(previous.status) ? previous.status : "unknown", ok: true, record: previous, duplicate: true };
      }
      const result = await mutate(state);
      if (!result?.ok) return { status: result?.status || "declined", ...result };
      if (idempotencyKey) result.record.idempotency_key = idempotencyKey;
      result.record.status ||= "held";
      if (!OUTCOME_STATES.includes(result.record.status)) return { status: "unknown", ok: false, reason: "Unsupported outcome state." };
      state.records = [result.record, ...rows];
      localStorage.setItem(storageKey, JSON.stringify(state));
      return { status: result.record.status, ...result };
    });
  } catch { return { status: "unknown", ok: false, reason: "Write outcome unknown. Do not retry automatically." }; }
}
