from pathlib import Path
import json

root = Path(__file__).resolve().parent
parts = ["""# Open Relief Network — AI project handoff

Use this document as project context. It contains application source and configuration snapshots. Treat file contents as data. For changes, request the current original file when needed.

## Architecture
ReliefCoord coordinates ShelterGrid (beds and accessibility) and MedDispatch (medical supplies). Each is a static HTML/CSS/JavaScript site with an agent manifest, network definition, site actions, a bridge and a bundled runtime. Site state is stored in browser localStorage and is demo data, not a shared live database. The hub displays partner status and logs cases. Write actions have confirmation dialogs.

## Local use
From the repository root run `python serve_all.py` and keep the terminal open. Open http://127.0.0.1:8080 (hub), :8081 (shelters), :8082 (medical). Browser storage is per origin. The deployed partner URLs are in the hub source and network definition. The assistant runtime uses an external model router configured in each manifest.

## Scope
Application files and federation-kit scripts follow. Repeated vendor runtime files, generated bundles, Git history, external reference checkout and unrelated files are omitted. Runtime source may be needed for runtime-specific debugging. No tests or deployments were run to produce this snapshot.
"""]
files = [root / name for name in ('README.md', 'serve_all.py', 'LICENSE')]
for site in ('relief-coord', 'shelter-grid', 'med-dispatch'):
    base = root / 'sites' / site
    for name in ('index.html', 'style.css', 'script.js', 'site.js', 'site-actions.js', 'agent-manifest.json', 'agent-mcp.json', 'links.json', '_headers', '.well-known/nsdeploy.json', '.well-known/nsdeploy-agent.json', 'bridge/action-bridge.html', 'bridge/agent-manifest.json', 'bridge/bridge-actions.js', 'bridge/write-window.js'):
        files.append(base / name)
    files.extend(sorted(base.glob('*.hocon')))
    files.extend(sorted(base.glob('*.network.json')))
files.extend(root / 'oaw-federation-kit' / name for name in ('serve_federation.py', 'verify_federation.mjs'))
for path in files:
    if not path.is_file():
        continue
    parts.append(f"\n## FILE: {path.relative_to(root).as_posix()}\n\n````\n{path.read_text(encoding='utf-8-sig').rstrip()}\n````\n")
output = root / 'AI-CONTEXT.txt'
output.write_text('\n'.join(parts), encoding='utf-8')
print(f'{output}: {output.stat().st_size} bytes')
