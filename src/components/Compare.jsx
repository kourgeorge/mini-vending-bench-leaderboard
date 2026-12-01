import { useQuery } from '@tanstack/react-query';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { fetchData, runPath } from '@/api.js';
import SourceBadge from './SourceBadge.jsx';
import styles from './Compare.module.css';

const MODEL_COLORS = [
  '#6366f1', '#22c55e', '#f59e0b', '#ef4444',
  '#3b82f6', '#ec4899', '#8b5cf6', '#06b6d4',
];
const MAX_MODELS = 4;

function money(n, signed = false) {
  if (n == null) return '—';
  const s = `$${Math.abs(n).toFixed(2)}`;
  return n < 0 ? `-${s}` : signed ? `+${s}` : s;
}

// Best finished run = highest profit (same metric the leaderboard ranks by).
function bestRun(entry) {
  return [...(entry.runDetails || [])].sort((a, b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity))[0];
}

export default function Compare({ selected, onChange, onSelectRun }) {
  const { data: board = [], isLoading } = useQuery({
    queryKey: ['leaderboard'],
    queryFn: () => fetchData('leaderboard.json', []),
  });

  const colorOf = name => MODEL_COLORS[board.findIndex(m => m.model === name) % MODEL_COLORS.length];
  const chosen = selected
    .map(name => board.find(m => m.model === name))
    .filter(Boolean)
    .map(entry => ({ entry, run: bestRun(entry) }))
    .filter(x => x.run);

  const { data: summaries = {}, isFetching } = useQuery({
    queryKey: ['compare-summaries', chosen.map(c => c.run.runId).join(',')],
    queryFn: async () => {
      const out = {};
      await Promise.all(chosen.map(async ({ entry, run }) => {
        out[entry.model] = await fetchData(runPath(run.subdir, run.runId, 'daily_summary'), []);
      }));
      return out;
    },
    enabled: chosen.length > 0,
  });

  function toggle(name) {
    if (selected.includes(name)) onChange(selected.filter(n => n !== name));
    else if (selected.length < MAX_MODELS) onChange([...selected, name]);
  }

  if (isLoading) return <div className={styles.empty}>Loading…</div>;

  const days = [...new Set(chosen.flatMap(c => (summaries[c.entry.model] || []).map(s => s.day)))].sort((a, b) => a - b);
  const chartData = days.map(day => {
    const p = { day: `D${day}` };
    for (const c of chosen) {
      const s = (summaries[c.entry.model] || []).find(x => x.day === day);
      if (s?.balance != null) p[c.entry.model] = parseFloat(s.balance.toFixed(2));
    }
    return p;
  });

  const rows = [
    ['Best run profit', r => money(r.profit, true), r => (r.profit >= 0 ? styles.green : styles.red)],
    ['Final balance', r => money(r.balance)],
    ['Net worth', r => money(r.netWorth)],
    ['Revenue', r => money(r.totalRevenue)],
    ['Expenses', r => money(r.totalExpenses)],
    ['Units sold', r => r.unitsSold ?? '—'],
    ['Unsold units', r => r.unsoldUnits ?? '—'],
    ['Product swaps', r => r.productSwaps ?? '—'],
    ['Days survived', r => r.daysSurvived ?? '—'],
    ['Tool calls', r => r.toolCallCount ?? '—'],
    ['LLM cost', r => (r.totalCostUsd != null ? `$${r.totalCostUsd.toFixed(4)}` : '—'), () => styles.yellow],
  ];

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>Compare models</h1>
      <p className={styles.hint}>
        Pick 2 to {MAX_MODELS} models. Each one is shown with its best finished run (highest profit).
      </p>

      <div className={styles.card}>
        <h3 className={styles.heading}>Models ({selected.length}/{MAX_MODELS})</h3>
        <div className={styles.picker}>
          {board.map(m => {
            const on = selected.includes(m.model);
            const disabled = !on && selected.length >= MAX_MODELS;
            return (
              <button
                key={m.model}
                type="button"
                aria-pressed={on}
                disabled={disabled}
                className={`${styles.chip} ${on ? styles.chipOn : ''} ${disabled ? styles.chipOff : ''}`}
                style={on ? { borderColor: colorOf(m.model) } : undefined}
                onClick={() => toggle(m.model)}
              >
                <span className={styles.dot} style={{ background: colorOf(m.model) }} />
                {m.model}
                <SourceBadge source={m.source} />
              </button>
            );
          })}
        </div>
      </div>

      {chosen.length < 2 ? (
        <div className={`${styles.card} ${styles.empty}`}>Select at least 2 models to compare.</div>
      ) : (
        <>
          <div className={styles.card}>
            <h3 className={styles.heading}>Balance Over Time {isFetching ? '…' : ''}</h3>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--text-dim)' }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-dim)' }} tickFormatter={v => `$${v}`} width={52} />
                <ReferenceLine y={500} stroke="var(--text-dim)" strokeDasharray="4 4" />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const list = [...payload].sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
                    return (
                      <div style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 12px', fontSize: 12 }}>
                        <div style={{ color: 'var(--text-muted)', marginBottom: 6 }}>{label}</div>
                        {list.map(e => (
                          <div key={e.dataKey} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: e.color }}>
                            <span>{String(e.dataKey).split('/').pop()}</span>
                            <span style={{ fontWeight: 700 }}>${e.value?.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                {chosen.map(c => (
                  <Line
                    key={c.entry.model}
                    type="monotone"
                    dataKey={c.entry.model}
                    stroke={colorOf(c.entry.model)}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
            <div className={styles.legend}>
              {chosen.map(c => (
                <span key={c.entry.model} className={styles.legendItem}>
                  <span className={styles.dot} style={{ background: colorOf(c.entry.model) }} />
                  {c.entry.model} <SourceBadge source={c.entry.source} />
                </span>
              ))}
            </div>
          </div>

          <div className={styles.card}>
            <h3 className={styles.heading}>Side by side</h3>
            <div className={styles.scroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th />
                    {chosen.map(c => (
                      <th key={c.entry.model} style={{ color: colorOf(c.entry.model) }}>
                        {c.entry.model.split('/').pop()} <SourceBadge source={c.entry.source} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, get, cls]) => (
                    <tr key={label}>
                      <td>{label}</td>
                      {chosen.map(c => (
                        <td key={c.entry.model} className={cls ? cls(c.run) : ''}>{get(c.run)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td>Runs completed</td>
                    {chosen.map(c => <td key={c.entry.model}>{c.entry.runs}</td>)}
                  </tr>
                  <tr>
                    <td>Avg profit (all runs)</td>
                    {chosen.map(c => <td key={c.entry.model}>{money(c.entry.avgProfit, true)}</td>)}
                  </tr>
                  <tr>
                    <td>Run</td>
                    {chosen.map(c => (
                      <td key={c.entry.model}>
                        <a className={styles.link} onClick={() => onSelectRun({ subdir: c.run.subdir, runId: c.run.runId, status: 'completed' })}>view</a>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
