const CACHE = "relief-coord-shell-v3";
const ASSETS = ["./", "./index.html", "./style.css", "./script.js", "./site.js", "./agent-manifest.json", "./links.json", "./feed.json", "./shared/offline.js", "./shared/slips.js", "./shared/qrcode.mjs", "./shared/QR-LICENSE.txt", "./coordination.js", "./intake.js", "./shelter-grid-feed.json", "./med-dispatch-feed.json", "./oaw-node-kit/sheet-to-node.html", "./oaw-node-kit/sheet-to-node.js", "./oaw-node-kit/safe-actions.js", "./oaw-node-kit/sample-shelters.csv", "./runtime/action-bridge.js", "./runtime/action-transport.js", "./runtime/actions.js", "./runtime/byok.js", "./runtime/cruse-render.js", "./runtime/cruse.js", "./runtime/discovered-actions.js", "./runtime/engine.js", "./runtime/enter-key.js", "./runtime/execution-stream.js", "./runtime/form-actions.js", "./runtime/hocon.js", "./runtime/in-use-line.js", "./runtime/index.js", "./runtime/kernel.js", "./runtime/langchain-runner.mjs", "./runtime/LICENSE.txt", "./runtime/llm.js", "./runtime/mcp.js", "./runtime/model.js", "./runtime/openrouter-connect.js", "./runtime/otari-connect.js", "./runtime/provider-error.js", "./runtime/provider-http-error.js", "./runtime/README.md", "./runtime/remote.js", "./runtime/runner.js", "./runtime/sandbox-worker.js", "./runtime/sandbox.js", "./runtime/trace.js", "./runtime/trusted-types.js", "./runtime/turn-control.js", "./runtime/turn-status.js", "./runtime/ui.js", "./runtime/web-crypto.js", "./runtime/generated/agent-runner.bundle.js", "./runtime/generated/graph.gen.mjs", "./runtime/generated/sly_data.gen.mjs", "./runtime/generated/validation.gen.mjs", "./agent-mcp.json", "./.well-known/nsdeploy.json", "./.well-known/nsdeploy-agent.json", "./bridge/action-bridge.html", "./bridge/agent-manifest.json"];
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
let simulatedOffline = false;
self.addEventListener("message", event => { if (event.data?.type === "offline") simulatedOffline = Boolean(event.data.value); });
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
 const url = new URL(event.request.url);
 if (event.request.method !== "GET") return;
 if (simulatedOffline && url.origin !== location.origin) { event.respondWith(Promise.resolve(new Response("Offline simulation", {status: 503}))); return; }
 if (url.origin !== location.origin) return;
 const isPageOrStyle = event.request.mode === "navigate" || /\.(html|css)$/i.test(url.pathname);
 if (isPageOrStyle) {
   event.respondWith(fetch(event.request).then(response => {
     if (response.ok) caches.open(CACHE).then(cache => cache.put(event.request, response.clone()));
     return response;
   }).catch(async () => (await caches.match(event.request)) || (await caches.match("./index.html"))));
   return;
 }
 if (url.pathname.endsWith("/feed.json")) {
   event.respondWith(fetch(event.request).then(response => { if(response.ok) caches.open(CACHE).then(c=>c.put(event.request,response.clone())); return response; }).catch(()=>caches.match(event.request)));
   return;
 }
 event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => { if(response.ok) caches.open(CACHE).then(c=>c.put(event.request,response.clone())); return response; })));
});
