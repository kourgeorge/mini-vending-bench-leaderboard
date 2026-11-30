# Mini Vending Bench Leaderboard

The public website for Mini Vending Bench. It is a static React + Vite site that
reads plain JSON files from `public/data/`. There is no server or API.

The benchmark itself (running the agents) lives in the separate
`mini-vending-bench` repo. This repo only shows the results.

Live site: https://vending.kour.me/

## Update the results

Run one command from this repo:

```
npm run publish-results
```

It exports the results from the `mini-vending-bench` repo, replaces
`public/data/`, checks the site still builds, then commits
("Update results (date, N runs)") and pushes to `main`.

- The benchmark repo is expected at `../mini-vending-bench`. Use
  `BENCH_REPO=/other/path npm run publish-results` to change that.
- `npm run publish-results -- --no-push` commits but does not push.
- `npm run publish-results -- --dry-run` does everything except commit and push,
  and shows what would change.
- It stops if you have other uncommitted changes outside `public/data`, and it
  never force pushes.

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
npm run dev        # http://localhost:5173/
npm run build
npm run preview
```

## Notes

- The site uses hash routes (`#/`, `#/runs`, `#/run/<subdir>/<runId>`), so
  refreshing a page works on GitHub Pages.
- The Vite base path is `/` (custom domain vending.kour.me, set by `public/CNAME`). If you rename the
  repo, change `base` in `vite.config.js`.
