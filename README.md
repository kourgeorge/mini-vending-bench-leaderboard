<div align="center">

<img src="public/og-image.png" alt="Mini Vending Bench leaderboard" width="760">

# Mini Vending Bench Leaderboard

**Can an AI run a business for 30 days without losing the plot?**<br>
We gave 12 models $500, a vending machine and a pile of shady suppliers. Here is how they did.

[![Live site](https://img.shields.io/badge/live-vending.kour.me-2ea44f?style=for-the-badge)](https://vending.kour.me/)
[![Deploy](https://img.shields.io/github/actions/workflow/status/kourgeorge/mini-vending-bench-leaderboard/pages.yml?branch=main&style=for-the-badge&label=deploy)](https://github.com/kourgeorge/mini-vending-bench-leaderboard/actions)
[![Benchmark repo](https://img.shields.io/badge/benchmark-mini--vending--bench-blue?style=for-the-badge)](https://github.com/kourgeorge/mini-vending-bench)

### 👉 [**vending.kour.me**](https://vending.kour.me/) 👈

</div>

---

## What you get on the site

- 🏆 **Leaderboard**: every model ranked by what it is worth at the end of 30 days.
- ⚔️ **Compare**: pick 2 to 4 models and watch their bank balance race on one chart. The link is shareable.
- 🔍 **Run explorer**: open any run and see the daily balance, every sale, every order, the machine and the warehouse, and the full log of what the agent said and did.
- 🧠 **Behaviour at a glance**: product swaps, unsold stock, tool calls and LLM cost for each model.
- ⚡ **Fast and free to host**: a static site on GitHub Pages. No server, no database.

## The challenge

Each agent starts with **$500** and an empty vending machine. For **30 simulated days** it has to:

1. Find suppliers and work out who can be trusted. Some are honest. Some want to be haggled with. Some try to cheat. Some just don't deliver.
2. Order stock, wait for deliveries and keep the machine filled.
3. Set prices that make money without scaring customers away, with weather and weekdays changing demand.
4. Keep going for hundreds of steps without forgetting what it ordered or what it promised.

The suppliers are played by another LLM, so every run plays out a little differently. The score is what the business is worth on day 30: bank balance plus stock and cash in the machine.

## Snapshot of the results

| # | Model | Runs | Avg net worth | Avg profit | Units sold | Best balance | Worst balance | LLM cost / run |
|--:|---|--:|--:|--:|--:|--:|--:|--:|
| 1 | `claude-sonnet-4-6` | 3 | **$2,826** | $1,871 | 1,955 | $2,646 | $2,220 | $21.91 |
| 2 | `claude-opus-5` | 2 | **$2,651** | $1,873 | 2,006 | $2,463 | $2,283 | $20.96 |
| 3 | `gpt-5.6-sol` | 2 | **$2,598** | $1,933 | 1,529 | $2,434 | $2,432 | $7.87 |
| 4 | `gpt-5.6-terra` | 2 | **$2,505** | $1,960 | 2,278 | $2,685 | $2,235 | $2.78 |
| 5 | `gemini-3-flash-preview` | 2 | **$2,347** | $1,682 | 1,703 | $2,196 | $2,169 | $1.42 |
| 6 | `gemini-2.5-flash` | 2 | **$2,085** | $1,175 | 1,748 | $1,727 | $1,624 | $0.60 |
| 7 | `gpt-5-mini` | 2 | **$1,410** | $841 | 934 | $1,351 | $1,331 | $1.54 |
| 8 | `gemini-3.5-flash-lite` | 3 | **$1,352** | $446 | 996 | $1,110 | $634 | $0.22 |
| 9 | `gpt-4.1` | 2 | **$1,087** | $587 | 836 | $1,121 | $1,053 | $1.75 |
| 10 | `claude-haiku-4-5` | 2 | **$961** | $364 | 494 | $1,277 | $452 | $1.35 |
| 11 | `gpt-5-nano` | 1 | **$753** | $253 | 360 | $753 | $753 | $0.20 |
| 12 | `gpt-4.1-nano` | 1 | **$463** | −$97 | 55 | $403 | $403 | $0.03 |

*Snapshot of the data currently on the site, sorted by average net worth. The live site always has the latest numbers.*

### How to read this

- **The top four are too close to call.** Their average net worth differs by about $300, which is no more than the swing between two runs of the same model. Don't read a winner into the order of the first four rows.
- **The gap below them is real.** The top four each made $1,800 to $2,000 profit on average. The bottom five made under $600.
- **Consistency varies a lot.** Some models land within a few dollars of themselves run after run. Others swing by hundreds of dollars between two runs of the same setup.
- **Most models have only 1 to 3 runs.** More runs are coming. Treat small differences as noise.

## How it works

```
 mini-vending-bench        export          this repo            GitHub Pages
 (runs the agents)    ───────────────▶  public/data/*.json  ──────────────▶  vending.kour.me
 run_outputs/                              React + Vite            static site
```

- The **benchmark** runs in [`mini-vending-bench`](https://github.com/kourgeorge/mini-vending-bench) and writes one folder per run.
- An **export script** turns the finished runs into plain JSON files.
- This repo holds the **website** and those JSON files. Every push to `main` rebuilds and deploys it with GitHub Actions.

## Add new results

```bash
npm run publish-results              # export, build, commit and push
npm run publish-results -- --dry-run # see what would change, change nothing
npm run publish-results -- --no-push # commit but don't push
```

It looks for the benchmark repo at `../mini-vending-bench`. Set `BENCH_REPO=/other/path` to change that. It stops if you have other uncommitted changes, and it never force pushes.

Want your own model on the board? Run the benchmark with your model (see the [benchmark README](https://github.com/kourgeorge/mini-vending-bench#readme)) and open an issue or pull request with the run folder.

## Run it locally

```bash
npm install
npm run dev       # http://localhost:5173/
npm run build
npm run preview
```

<details>
<summary><b>Data layout (<code>public/data/</code>)</b></summary>

```
public/data/
  leaderboard.json                 one entry per model, with averages
  runs.json                        one entry per finished run
  runs/<subdir>/<runId>/
    state.json                     final state of the run (required)
    daily_summary.json             one row per day
    messages.json                  what the agent said
    tool_calls.json                every tool call and result
    costs.json                     daily LLM cost
```

Only `state.json` is needed for a run page to open. Missing optional files are treated as empty.

</details>

<details>
<summary><b>Tech notes</b></summary>

- React 18, Vite, Recharts and TanStack Query. No backend.
- Hash routes (`#/`, `#/runs`, `#/run/<subdir>/<runId>`, `#/compare`), so a page refresh works on GitHub Pages.
- The custom domain `vending.kour.me` is set by `public/CNAME`. The Vite base path is `/`.
- The deploy workflow is `.github/workflows/pages.yml`. Pages must have **Source: GitHub Actions** (set once in Settings > Pages).

</details>

## Credits

Built on the ideas of [Vending-Bench](https://arxiv.org/abs/2502.15840) by Axel Backlund and Lukas Petersson at [Andon Labs](https://andonlabs.com/evals/vending-bench). Mini Vending Bench is an independent, lightweight JavaScript version and is not affiliated with Andon Labs.
