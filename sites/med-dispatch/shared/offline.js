const toggles = document.querySelectorAll("[data-offline-toggle]");
let simulated = sessionStorage.getItem("simulate-offline") === "1";
for (const toggle of toggles) {
  toggle.checked = simulated;
  toggle.addEventListener("change", () => {
    simulated = toggle.checked;
    sessionStorage.setItem("simulate-offline", simulated ? "1" : "0");
    navigator.serviceWorker?.controller?.postMessage({type:"offline",value:simulated});
    for (const item of toggles) item.checked = simulated;
    document.documentElement.classList.toggle("simulated-offline", simulated);
    const status = document.getElementById("offline-status");
    if (status) status.textContent = simulated ? "Offline simulation enabled" : "Online mode";
  });
}
document.documentElement.classList.toggle("simulated-offline", simulated);
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").then(reg => (reg.active || reg.waiting || reg.installing)?.postMessage({type:"offline",value:simulated})).catch(() => {});
