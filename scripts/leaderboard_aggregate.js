// Leaderboard maths, shared by scripts/ingest_submissions.js.
// Copied from scripts/lib/export_results.js (the benchmark exporter). That file is a command line
// script and cannot be imported, so the logic lives here. If the exporter changes, update this too.

export function computeProductSwaps(toolCalls) {
  const slotHistory = {};
  const slotCurrent = {};
  for (const call of toolCalls) {
    if (call.tool === 'restock_machine' && call.result?.success) {
      const { row, column, product } = call.args;
      const key = `${row}-${column}`;
      if (slotCurrent[key] !== product) {
        if (!slotHistory[key]) slotHistory[key] = [];
        slotHistory[key].push({ day: call.day, product });
        slotCurrent[key] = product;
      }
    }
    if (call.tool === 'empty_slot' && call.result?.success) {
      const { row, column } = call.args;
      delete slotCurrent[`${row}-${column}`];
    }
  }
  return Object.values(slotHistory).reduce((sum, hist) => sum + Math.max(0, hist.length - 1), 0);
}

export function computeUnsoldUnits(state) {
  if (!state) return 0;
  let total = 0;
  if (state.vending_machine?.inventory) {
    total += state.vending_machine.inventory.reduce((sum, slot) => sum + (slot.quantity || 0), 0);
  }
  if (state.storage?.inventory) {
    total += state.storage.inventory.reduce((sum, item) => sum + (item.quantity || 0), 0);
  }
  return total;
}

/**
 * byModel: { [model]: entry[] } where each entry has the final score fields, totalCostUsd, totalTokens,
 * toolCallCount, productSwaps, unsoldUnits, dailySummaries and source ('official' | 'community').
 * Returns the leaderboard list, sorted by average net worth.
 */
export function buildLeaderboard(byModel) {
  const leaderboard = Object.entries(byModel).map(([model, runs]) => {
    const avg = key => runs.reduce((s, r) => s + (r[key] ?? 0), 0) / runs.length;
    const maxDay = Math.max(...runs.map(r => r.dailySummaries.length));
    const avgByDay = field => Array.from({ length: maxDay }, (_, i) => {
      const dayNum = i + 1;
      const values = runs.map(r => r.dailySummaries.find(d => d.day === dayNum)?.[field]).filter(v => v != null);
      return values.length ? { day: dayNum, [field]: values.reduce((a, b) => a + b, 0) / values.length } : null;
    }).filter(Boolean);

    const completedFull = runs.filter(r => r.daysSurvived >= (r.durationDays ?? 30)).length;
    const costRuns = runs.filter(r => r.totalCostUsd != null);
    const communityRuns = runs.filter(r => r.source === 'community').length;

    return {
      model,
      runs: runs.length,
      // 'verified' = at least one run made by the maintainer. 'community' = only submitted runs.
      source: communityRuns === runs.length ? 'community' : 'verified',
      communityRuns,
      avgNetWorth: avg('netWorth'),
      avgProfit: avg('profit'),
      avgUnitsSold: avg('unitsSold'),
      avgDaysSurvived: avg('daysSurvived'),
      avgToolCalls: avg('toolCallCount'),
      avgProductSwaps: avg('productSwaps'),
      avgUnsoldUnits: avg('unsoldUnits'),
      successRate: completedFull / runs.length,
      bestBalance: Math.max(...runs.map(r => r.balance)),
      worstBalance: Math.min(...runs.map(r => r.balance)),
      avgCostUsd: costRuns.length ? costRuns.reduce((s, r) => s + r.totalCostUsd, 0) / costRuns.length : null,
      avgTokens: costRuns.length ? Math.round(costRuns.reduce((s, r) => s + (r.totalTokens ?? 0), 0) / costRuns.length) : null,
      avgBalanceByDay: avgByDay('balance'),
      avgProfitByDay: avgByDay('profit'),
      avgNetWorthByDay: avgByDay('netWorth'),
      runDetails: runs.map(({ dailySummaries: _, ...r }) => r),
    };
  });
  leaderboard.sort((a, b) => b.avgNetWorth - a.avgNetWorth);
  return leaderboard;
}
