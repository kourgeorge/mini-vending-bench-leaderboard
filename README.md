# Mini Vending Bench Leaderboard

The public website for Mini Vending Bench. It is a static React + Vite site that
reads plain JSON files from `public/data/`. There is no server or API.

The benchmark itself (running the agents) lives in the separate
`mini-vending-bench` repo. This repo only shows the results.

Live site: https://kourgeorge.github.io/mini-vending-bench-leaderboard/

## Update the results

1. In the `mini-vending-bench` repo, run the export script
   (`scripts/export_results.js`). It writes the JSON files described below.
2. Copy the exported files into `public/data/` in this repo (replace the old ones).
3. Commit and push to `main`:

   ```
   git add public/data
   git commit -m "Update results"
   git push
   ```

The GitHub Actions workflow (`.github/workflows/pages.yml`) builds the site and
deploys it on every push to `main`.

### One-time GitHub setup

After creating the repo, go to **Settings > Pages** and set **Source** to
**GitHub Actions**. You only need to do this once.

## Data layout (`public/data/`)

These match the endpoints of the old dashboard API, one file per endpoint:

```
public/data/
  leaderboard.json                 same as old GET /api/leaderboard
  runs.json                        same as old GET /api/runs
  runs/<subdir>/<runId>/
    state.json                     state.json of the run
    daily_summary.json             daily_summary.jsonl as a JSON array
    messages.json                  messages.jsonl as a JSON array
    tool_calls.json                tool_calls.jsonl as a JSON array
    costs.json                     costs.jsonl as a JSON array
```

- `leaderboard.json`: array with one entry per model (`model`, `runs`,
  `avgNetWorth`, `avgProfit`, `avgUnitsSold`, `avgDaysSurvived`, `avgToolCalls`,
  `avgProductSwaps`, `avgUnsoldUnits`, `successRate`, `bestBalance`,
  `worstBalance`, `avgCostUsd`, plus the per-day averages and the list of runs).
- `runs.json`: array of runs (`subdir`, `runId`, `status`, `startedAt`,
  `currentDay`, `maxDays`, `balance`, `model`, `finalScore`, `finalCost`,
  `completedDays`).
- Missing optional files (messages, tool calls, costs) are treated as empty.
- Only `state.json` is required for a run page to open.

## Develop locally

```
npm install
npm run dev        # http://localhost:5173/mini-vending-bench-leaderboard/
npm run build
npm run preview
```

## Notes

- The site uses hash routes (`#/`, `#/runs`, `#/run/<subdir>/<runId>`), so
  refreshing a page works on GitHub Pages.
- The Vite base path is `/mini-vending-bench-leaderboard/`. If you rename the
  repo, change `base` in `vite.config.js`.
