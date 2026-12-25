import { qrcode } from "./qrcode.mjs";

export function encode(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decode(code) {
  if (typeof code !== "string" || code.length > 3000 || !/^[A-Za-z0-9_+\/=-]+$/.test(code)) {
    throw new Error("Enter a valid slip code.");
  }
  const base64 = code.replaceAll("-", "+").replaceAll("_", "/").replace(/=+$/, "");
  const bytes = Uint8Array.from(atob(base64 + "=".repeat((4 - base64.length % 4) % 4)), c => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function validateSlip(s, now = Date.now()) {
  if (!s || s.v !== 1 || typeof s.slip_id !== "string" || !/^RS-[A-F0-9]{8}$/.test(s.slip_id) ||
      !Number.isInteger(s.headcount) || s.headcount < 1 || s.headcount > 100 ||
      ![s.wheelchair, s.backup_power, s.cold_chain].every(v => typeof v === "boolean") ||
      typeof s.requested_items !== "string" || s.requested_items.length > 120 ||
      (s.requested_items && s.requested_items.split(",").some(id => !["insulin-cold-pack","portable-oxygen","trauma-first-aid","ors-hydration-box","asthma-inhaler-pack"].includes(id.trim()))) ||
      typeof s.requested_shelter !== "string" || s.requested_shelter.length > 100 ||
      s.status !== "requested" || !Number.isFinite(Date.parse(s.expires_at)) || Date.parse(s.expires_at) <= now ||
      Date.parse(s.expires_at) > now + 86400000) throw new Error("Invalid or expired relief slip.");
  return s;
}

export function validateReply(r) {
  if (!r || r.v !== 1 || typeof r.slip_id !== "string" || !/^RS-[A-F0-9]{8}$/.test(r.slip_id) ||
      !["shelter", "medical"].includes(r.node) || !["held", "declined"].includes(r.status)) {
    throw new Error("Invalid reply code.");
  }
  return r;
}

export function qrInto(container, text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${n + 8} ${n + 8}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Scannable QR code");
  const bg = document.createElementNS(ns, "rect");
  bg.setAttribute("width", "100%"); bg.setAttribute("height", "100%"); bg.setAttribute("fill", "white");
  const path = document.createElementNS(ns, "path");
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (qr.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  }
  path.setAttribute("d", d); path.setAttribute("fill", "black");
  svg.append(bg, path); container.replaceChildren(svg);
}

export function deskURL(node) {
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    return `${location.protocol}//${location.hostname}:${node === "shelter" ? 8081 : 8082}/desk.html`;
  }
  return `https://open-${node === "shelter" ? "shelter-grid" : "med-dispatch"}.netlify.app/desk.html`;
}
