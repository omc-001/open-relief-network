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
