Files copied from the benchmark repo (mini-vending-bench) so this repo can check submissions on its own.
Copy again when the benchmark changes. Do not edit by hand.

- official.json: the official-v1 profile (benchmark root official.json)
- official.js: settingsHash helper (src/utils/official.js). It reads official.json from the repo root by default; pass the path to scripts/lib/official.json instead.
- export_results.js: the exporter, source of the leaderboard aggregation logic
- net_worth.js: calculateNetWorth from src/env/simulation/state.js
- products.json: data/products.json (needed by calculateNetWorth)
