# Open Relief Network

Open Relief Network is a browser-first demo with three static sites. It has no application backend. Site changes live in browser storage, so separate browsers and devices do not share a reservation database.

## Sites

- ReliefCoord — deterministic shelter matching, anonymous Relief Slips, reply tracking, and optional AI-assisted intake.
- ShelterGrid — sample shelter catalog, capacity and accessibility display, browser-local reservations, and volunteer desk.
- MedDispatch — sample supply catalog, browser-local requests, and volunteer desk.

Live site URLs are configured in the code and manifests:

- ReliefCoord: https://open-relief-coord.netlify.app/
- ShelterGrid: https://open-shelter-grid.netlify.app/
- MedDispatch: https://open-med-dispatch.netlify.app/

## Local quickstart

1. Install Python 3 and Node.js.
2. From this folder run python serve_all.py.
3. Open http://127.0.0.1:8080 for ReliefCoord, :8081 for ShelterGrid, and :8082 for MedDispatch.
4. For Sheet-to-Node, open a second terminal at the repository root and run python -m http.server 8083, then open http://127.0.0.1:8083/oaw-node-kit/sheet-to-node.html.

The browser-native LLM assistant can be left unused. Local intake, deterministic matches and slip creation work without a model key. To try model-assisted parsing, enter a Mozilla Otari API key in the optional field. It is sent directly from the browser to Otari after the page asks for confirmation. Keep keys private and do not include them in bug reports.

## Five-minute Sheet-to-Node

1. Open the Sheet-to-Node page and select Load sample or upload/paste a CSV.
2. Keep the required columns id,name,area,capacity,available,wheelchair,power,pets,phone,updated_at.
3. Set allowed partner origins as HTTPS origins, one per line.
4. Download the ZIP and inspect its generated feed and manifest.
5. Upload the ZIP contents to a static host. The feed is a snapshot. The generated bundle does not provide a shared booking database.

oaw-node-kit/safe-actions.js contains reusable DOM text rendering, public feed projection, lock-based writes, idempotency and explicit unknown outcomes.

## Judge guide

- Zero-key path: run the three local sites, use Relief Slip intake without AI settings, inspect match reasons, create a slip and open its local desk link.
- Desk path: accept or decline a slip, then import the reply code on ReliefCoord. Device storage is origin-specific.
- Offline path: first load the sites while connected so the service worker can cache the static shell and feeds. Then use the offline simulation switch. Airplane mode needs the initial cache warm-up.
- Otari BYOK path: enter a key only in the optional parse field and review the confirmation prompt before submitting a description.

Relief Slips are anonymous browser-held requests with an expiry. They are not a dispatch, clinical approval, or shared transaction. A reply QR contains a short status code. Device-to-device transfer uses the slip URL hash, which is not sent in the HTTP request.

## Network JSON

Build each network JSON from HOCON with the official script and the paths shown below.

    node agentic-web/skills/agentify-website/scripts/build_network.mjs sites/relief-coord/relief_coord.hocon --manifest sites/relief-coord/agent-manifest.json --runtime sites/relief-coord/runtime --out sites/relief-coord/relief_coord.network.json
    node agentic-web/skills/agentify-website/scripts/build_network.mjs sites/shelter-grid/shelter_grid.hocon --manifest sites/shelter-grid/agent-manifest.json --runtime sites/shelter-grid/runtime --out sites/shelter-grid/shelter_grid.network.json
    node agentic-web/skills/agentify-website/scripts/build_network.mjs sites/med-dispatch/med_dispatch.hocon --manifest sites/med-dispatch/agent-manifest.json --runtime sites/med-dispatch/runtime --out sites/med-dispatch/med_dispatch.network.json

Everything is static HTML, CSS and JavaScript apart from the optional external model request.
