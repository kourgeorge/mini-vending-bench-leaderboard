#!/usr/bin/env node
/**
 * Add community submissions to the site data. Runs before every build (npm run build).
 *
 * Usage: node scripts/ingest_submissions.js [--data <public/data folder>] [--submissions <folder>]
 *
 * - Reads every submissions/*.json that passes scripts/validate_submission.js (bad ones are skipped with a warning).
 * - Writes each one to public/data/runs/community/<runId>/{state,daily_summary,messages,tool_calls,costs}.json
 * - Rebuilds public/data/runs.json and public/data/leaderboard.json from the maintainer runs plus the community runs.
 *
 * Safe to run again and again: the community folder is rebuilt from scratch and old community rows are
 * dropped from runs.json before the new ones are added. With no submissions, the output matches the maintainer data.
 * The maintainer export (npm run publish-results) replaces public/data; this script puts the community runs back.
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { validateSubmission } from './validate_submission.js';
import { buildLeaderboard, computeProductSwaps, computeUnsoldUnits } from './leaderboard_aggregate.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
let dataDir = join(ROOT, 'public/data');
let subDir = join(ROOT, 'submissions');
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--data') dataDir = resolve(args[++i]);
  else if (args[i] === '--submissions') subDir = resolve(args[++i]);
  else { console.error('Usage: node scripts/ingest_submissions.js [--data <dir>] [--submissions <dir>]'); process.exit(1); }
}

const readJSON = p => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf-8')) : null);
function writeJSON(rel, data) {
  const full = join(dataDir, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, JSON.stringify(data));
}

// 1. Maintainer rows (everything in runs.json except an earlier community pass)
const oldRows = (readJSON(join(dataDir, 'runs.json')) ?? []).filter(r => r.subdir !== 'community');
const rows = oldRows.map(r => ({ ...r, source: 'official' }));
const byModel = {};
const add = (model, entry) => (byModel[model] ??= []).push(entry);

// Same order as the exporter (folder order), so the averages come out the same.
const byFolder = [...oldRows].sort((a, b) => (a.subdir + '/' + a.runId).localeCompare(b.subdir + '/' + b.runId));
for (const row of byFolder) {
  const base = join(dataDir, 'runs', row.subdir, row.runId);
  const daily = readJSON(join(base, 'daily_summary.json')) ?? [];
  const toolCalls = readJSON(join(base, 'tool_calls.json')) ?? [];
  const state = readJSON(join(base, 'state.json'));
  add(row.model ?? 'unknown', {
    subdir: row.subdir,
    runId: row.runId,
    startedAt: row.startedAt,
    ...row.finalScore,
    totalCostUsd: row.finalCost?.totalCostUsd ?? null,
    totalTokens: row.finalCost?.totalTokens ?? null,
    toolCallCount: toolCalls.length,
    productSwaps: computeProductSwaps(toolCalls),
    unsoldUnits: computeUnsoldUnits(state),
    source: 'official',
    dailySummaries: daily,
  });
}

// 2. Community submissions
rmSync(join(dataDir, 'runs/community'), { recursive: true, force: true });
const seen = new Set(oldRows.map(r => r.runId));
let added = 0;
const names = existsSync(subDir) ? readdirSync(subDir).filter(f => f.endsWith('.json')).sort() : [];
for (const name of names) {
  const file = join(subDir, name);
  const result = validateSubmission(file, { dir: null });
  if (!result.ok) {
    console.warn(`Skipping ${name}:\n  - ${result.errors.join('\n  - ')}`);
    continue;
  }
  const sub = result.submission;
  if (seen.has(sub.runId)) {
    console.warn(`Skipping ${name}: run id ${sub.runId} was already added from another file.`);
    continue;
  }
  seen.add(sub.runId);

  const { state, daily_summary: daily, messages, tool_calls: toolCalls, costs } = sub.files;
  const base = `runs/community/${sub.runId}`;
  writeJSON(`${base}/state.json`, state);
  writeJSON(`${base}/daily_summary.json`, daily);
  writeJSON(`${base}/messages.json`, messages);
  writeJSON(`${base}/tool_calls.json`, toolCalls);
  writeJSON(`${base}/costs.json`, costs);

  const tsMatch = sub.runId.match(/run_(\d+)/);
  const startedAt = tsMatch ? new Date(parseInt(tsMatch[1])).toISOString() : (sub.submittedAt ?? null);
  const finalScore = sub.finalScore;
  const officialSettings = result.kind === 'official';
  add(sub.model, {
    subdir: 'community',
    runId: sub.runId,
    startedAt,
    ...finalScore,
    totalCostUsd: sub.finalCost?.totalCostUsd ?? null,
    totalTokens: sub.finalCost?.totalTokens ?? null,
    toolCallCount: toolCalls.length,
    productSwaps: computeProductSwaps(toolCalls),
    unsoldUnits: computeUnsoldUnits(state),
    source: 'community',
    officialSettings,
    submitter: sub.submitter,
    dailySummaries: daily,
  });
  rows.push({
    subdir: 'community',
    runId: sub.runId,
    status: 'completed',
    startedAt,
    currentDay: state?.simulation?.current_day ?? null,
    maxDays: state?.simulation?.max_days ?? null,
    balance: state?.finances?.balance ?? null,
    model: sub.model,
    finalScore,
    finalCost: sub.finalCost ?? null,
    completedDays: daily.length,
    source: 'community',
    officialSettings,
    submitter: sub.submitter,
  });
  added++;
}

// 3. Write the site data
rows.sort((a, b) => (b.startedAt ?? '').localeCompare(a.startedAt ?? ''));
writeJSON('runs.json', rows);
writeJSON('leaderboard.json', buildLeaderboard(byModel));

console.log(`Ingest: ${added} community runs added, ${oldRows.length} maintainer runs, ${Object.keys(byModel).length} models.`);
