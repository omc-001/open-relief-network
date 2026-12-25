import { catalogs, matchShelters, createSlip, importReply, slipStatus } from "./coordination.js";
import { qrInto, encode, deskURL } from "./shared/slips.js";

const el = id => document.getElementById(id);
let matches = [], selected = "", need, offline = sessionStorage.getItem("simulate-offline") === "1";
let scanning = false, scanStream = null;
const message = text => { el("intake-message").textContent = text; };
function showSlipStatus(slip) {
  if (!slip) return;
  el("slip-result").hidden = false;
  el("slip-id").textContent = slip.slip_id;
  const badge = el("slip-status-badge");
  const status = ["requested", "held", "declined", "expired", "unknown"].includes(slip.status)
    ? slip.status : "unknown";
  badge.className = `status-badge status-${status}`;
  badge.textContent = `Status: ${status.toUpperCase()}`;
}
function readNeed() {
  return { n: Number(el("need-count").value), w: el("need-wheel").checked,
    p: el("need-power").checked, c: el("need-cold").checked, items: el("need-items").value.trim() };
}
function fill(n) {
  el("need-count").value = n.n || 1;
  el("need-wheel").checked = !!n.w; el("need-power").checked = !!n.p; el("need-cold").checked = !!n.c;
  el("need-items").value = n.items || "";
}
el("need-form").addEventListener("submit", async event => {
  event.preventDefault();
  need = readNeed(); selected = "";
  if (!Number.isInteger(need.n) || need.n < 1 || need.n > 100) return message("Enter 1–100 people.");
  try {
    const feeds = await catalogs(offline);
    matches = matchShelters(need, feeds.shelter.shelters);
    const list = el("match-list"); list.replaceChildren();
    for (const match of matches) {
      const card = document.createElement("article"); card.className = "card";
      const title = document.createElement("h3");
      title.textContent = `${match.shelter.name} · ${match.matched ? "Matched" : "Rejected / not confirmed"}`;
      const reasons = document.createElement("p"); reasons.textContent = match.reasons.join(" · ");
      const age = document.createElement("p"); age.textContent = `Catalog as of ${new Date(feeds.shelter.updated_at).toLocaleString()}`;
      card.append(title, reasons, age);
      if (match.matched) {
        const button = document.createElement("button"); button.className = "btn-primary"; button.textContent = "Select shelter";
        button.addEventListener("click", () => {
          selected = match.shelter.name;
          el("selection").textContent = `Selected: ${selected}`;
          el("make-slip").disabled = false;
        }); card.append(button);
      }
      list.append(card);
    }
    el("matches-step").hidden = false; el("make-slip").disabled = true;
    el("selection").textContent = "Select a matching shelter.";
    message("Matches use the latest available catalog snapshot.");
  } catch (error) { message(error.message); }
});
el("make-slip").addEventListener("click", async () => {
  if (!need || !selected) return;
  if (!confirm("Create a relief slip for the selected shelter and requested items?")) return;
  try {
    const slip = await createSlip({ ...need, shelter: selected });
    el("slip-result").hidden = false;
    showSlipStatus(slip);
    el("slip-text").value = "";
    for (const [node, target] of [["shelter","shelter-qr"], ["medical","medical-qr"]]) {
      const box = el(target); box.replaceChildren();
      if (node === "medical" && !slip.requested_items) continue;
      const url = deskURL(node) + "#slip=" + encode(slip);
      const link = document.createElement("a"); link.href = url; link.textContent = `Open ${node} desk`;
      const qr = document.createElement("div"); qr.className = "qr"; qrInto(qr, url);
      box.append(link, qr);
      el("slip-text").value += url + "\n";
    }
    message(`Requested · expires ${new Date(slip.expires_at).toLocaleString()}`);
    el("make-slip").disabled = true;
  } catch (error) { message(error.message); }
});
el("copy-slip").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(el("slip-text").value); message("Desk URLs copied."); }
  catch { el("slip-text").select(); message("Select and copy the desk URLs."); }
});
el("import-reply").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const slip = await importReply(el("reply-input").value);
    showSlipStatus(slip);
    message(`${slip.slip_id}: ${slip.status} · ${JSON.stringify(slip.replies)}`);
  } catch (error) { message(error.message); }
});
el("scan-reply").addEventListener("click", async () => {
  if (scanning) {
    scanning = false;
    scanStream?.getTracks().forEach(track => track.stop());
    return;
  }
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) {
    message("Camera QR scanning is unavailable here. Paste the reply code instead.");
    return;
  }
  const video = el("scan-view");
  try {
    const detector = new BarcodeDetector({ formats: ["qr_code"] });
    scanning = true;
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    video.srcObject = scanStream; video.hidden = false; await video.play();
    el("scan-reply").textContent = "Stop scanning";
    message("Point the camera at the reply QR.");
    while (scanning && scanStream.active) {
      const codes = await detector.detect(video);
      if (codes.length) {
        el("reply-input").value = codes[0].rawValue;
        el("import-reply").requestSubmit();
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 180));
    }
  } catch { message("Could not scan the reply. Paste its reply code instead."); }
  finally { scanning = false; scanStream?.getTracks().forEach(track => track.stop()); scanStream = null; video.srcObject = null; video.hidden = true; el("scan-reply").textContent = "Scan Reply"; }
});
el("status-form").addEventListener("submit", event => {
  event.preventDefault();
  const slip = slipStatus(el("status-id").value.trim());
  if (slip) showSlipStatus(slip);
  message(slip ? `${slip.slip_id}: ${slip.status} · ${JSON.stringify(slip.replies)}` : "Slip not found on this device.");
});
el("offline-toggle").checked = offline;
el("offline-toggle").addEventListener("change", () => {
  offline = el("offline-toggle").checked;
  sessionStorage.setItem("simulate-offline", offline ? "1" : "0");
  for (const toggle of document.querySelectorAll("[data-offline-toggle]")) toggle.checked = offline;
  message(offline ? "Using bundled offline snapshots." : "Online catalog lookup enabled.");
});
// Basic local parsing works without a model or network.
el("parse-local").addEventListener("click", () => {
  const text = el("need-text").value.toLowerCase();
  const number = text.match(/\d+|[०-९]+/u)?.[0]?.replace(/[०-९]/g, c => String(c.charCodeAt(0) - 0x966));
  fill({ n: Number(number) || 1, w: /wheelchair|silla de ruedas|व्हीलचेयर|अभिगम/u.test(text),
    p: /power|electricidad|बिजली|वीज/u.test(text), c: /insulin|insulina|insulina|oxygen|oxígeno|इंसुलिन|इन्सुलिन|ऑक्सीजन/u.test(text),
    items: /insulin|insulina|इंसुलिन|इन्सुलिन/u.test(text) ? "insulin-cold-pack" : /oxygen|oxígeno|ऑक्सीजन/u.test(text) ? "portable-oxygen" : "" });
  message("Draft filled. Review every field before matching.");
});
el("parse-model").addEventListener("click", async () => {
  const apiKey = el("model-key").value.trim(), text = el("need-text").value.trim();
  if (!apiKey || !text) return message("Enter a key and a description first.");
  if (!confirm("Send this description to Mozilla Otari for parsing?")) return;
  try {
    const response = await fetch("https://api.otari.ai/api/v1/chat/completions", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: "alibaba/qwen3.8-flash", messages: [
        { role: "system", content: "Extract a JSON object only: n integer 1-100, w wheelchair boolean, p backup power boolean, c cold chain or oxygen boolean, items comma-separated IDs insulin-cold-pack,portable-oxygen,trauma-first-aid,ors-hydration-box,asthma-inhaler-pack. Understand Hindi, Marathi, English and Spanish. No names." },
        { role: "user", content: text }
      ] })
    });
    if (!response.ok) throw new Error("Model request failed.");
    const result = await response.json();
    const draft = JSON.parse(result.choices[0].message.content.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    fill(draft); message("Model draft filled. Review before matching.");
  } catch { message("Could not parse with the model. Use local parsing or fill the form."); }
});


