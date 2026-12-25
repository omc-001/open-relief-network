#!/usr/bin/env node

const urls = process.argv.slice(2);
if (urls.length === 0) {
  console.error("Usage: node verify_federation.mjs <URL> [URL ...]");
  process.exit(1);
}

let passed = 0;
let failed = 0;
const check = (ok, label) => {
  if (ok) {
    passed += 1;
    console.log(`  [PASS] ${label}`);
  } else {
    failed += 1;
    console.error(`  [FAIL] ${label}`);
  }
};

async function fetchJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { response, body: await response.json() };
}

const sites = [];
for (const input of urls) {
  let base;
  try {
    base = new URL(input.endsWith("/") ? input : `${input}/`);
    const manifestURL = new URL("agent-manifest.json", base);
    const { response: manifestResponse, body: manifest } = await fetchJSON(manifestURL);
    check(true, `manifest ${base}`);
    check(Boolean(manifestResponse.headers.get("access-control-allow-origin")), `CORS ${base}`);

    const discoveryURL = new URL(".well-known/nsdeploy.json", base);
    await fetchJSON(discoveryURL);
    check(true, `.well-known ${base}`);

    const networkPath = manifest?.networks?.[0]?.hocon;
    if (typeof networkPath !== "string") throw new Error("manifest has no first network URL");
    await fetchJSON(new URL(networkPath, base));
    check(true, `network ${base}`);

    if (typeof manifest?.actions?.bridge === "string") {
      await fetch(new URL(manifest.actions.bridge, base)).then(response => {
        check(response.ok, `bridge ${base}`);
      });
    }
    sites.push({ origin: base.origin, manifest });
  } catch (error) {
    check(false, `${input}: ${error.message}`);
  }
}

const peers = new Set(sites[0]?.manifest?.allowed_peers || []);
for (const site of sites.slice(1)) {
  check(peers.has(site.origin) || peers.has("*"), `peer ${site.origin}`);
}

console.log(`Summary: ${passed} passed, ${failed} failed.`);
process.exitCode = failed > 0 ? 1 : 0;
