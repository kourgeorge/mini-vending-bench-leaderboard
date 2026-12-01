#!/usr/bin/env node
/**
 * Check one community submission file (schema 1).
 *
 * Usage: node scripts/validate_submission.js <file> [--dir <submissions_dir>] [--json]
 *
 * Prints a short report in markdown. Exit code 0 = all good, 1 = problems found.
 * The file is only read as data. Nothing in it is ever run.
 *
 * Checks:
 *  - file name, size (under 5 MB), schema 1 shape
 *  - no secrets (API keys, Bearer tokens, base URL hosts)
 *  - final score numbers are re-computed from the saved state and must match (within $0.01)
 *  - days match the daily summary
 *  - if the run says "official": settings match scripts/lib/official.json and the settings hash
 *  - the run id has not been submitted before
 *
 * Result is labelled "official" or "custom".
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, basename, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { calculateNetWorth } from './lib/net_worth.js';
import { settingsHash, loadOfficialProfile } from './lib/official.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
export const MAX_BYTES = 5 * 1024 * 1024;
const MONEY_TOLERANCE = 0.01;
const REDACTED = new Set(['', '***', 'redacted', '[redacted]', '<redacted>']);
const PLACEHOLDERS = new Set([...REDACTED, 'your-bearer-token-here', 'your-supervisor-agent-id', 'your-api-key-here']);
const FILE_KEYS = ['state', 'daily_summary', 'messages', 'tool_calls', 'costs'];

const SECRET_PATTERNS = [
  [/sk-[A-Za-z0-9_-]{16,}/, 'something that looks like an API key (sk-...)'],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/, 'a "Bearer ..." token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/, 'a GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/, 'a GitHub token'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
];
const SECRET_KEY_RE = /^(apikey|api_key|api-key|bearertoken|bearer_token|authorization|secret|password)$/i;
const BASE_URL_KEY_RE = /^(baseurl|base_url|base-url)$/i;

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const num = v => typeof v === 'number' && Number.isFinite(v);

let cachedProducts = null;
function products() {
  if (!cachedProducts) cachedProducts = JSON.parse(readFileSync(join(HERE, 'lib/products.json'), 'utf-8'));
  return cachedProducts;
}

function hostOf(url) {
  try { return new URL(url).hostname; } catch { return null; }
}

function walk(value, visit, path = '') {
  if (Array.isArray(value)) value.forEach((v, i) => walk(v, visit, `${path}[${i}]`));
  else if (isObj(value)) {
    for (const [k, v] of Object.entries(value)) {
      visit(k, v, path ? `${path}.${k}` : k);
      walk(v, visit, path ? `${path}.${k}` : k);
    }
  }
}

/**
 * Validate one submission file.
 * opts.dir: submissions folder, used to reject a run id that is already there (default: <repo>/submissions;
 *           null = skip that part, the maintainer runs in public/data/runs.json are still checked)
 * opts.checkDuplicates: set false to skip the duplicate check (default true)
 * Returns { ok, kind: 'official'|'custom'|null, errors, notes, submission, runId, model }
 */
export function validateSubmission(file, opts = {}) {
  const errors = [];
  const notes = [];
  const out = { ok: false, kind: null, errors, notes, submission: null, runId: null, model: null };
  const fail = msg => errors.push(msg);

  if (!existsSync(file)) { fail(`File not found: ${file}`); return out; }
  const name = basename(file);
  const size = statSync(file).size;
  if (size > MAX_BYTES) {
    fail(`File is too big: ${(size / 1024 / 1024).toFixed(1)} MB (the limit is 5 MB).`);
    return out;
  }
  const text = readFileSync(file, 'utf-8');

  // 1. Secrets (scan the raw text first so nothing hides in odd places)
  for (const [re, label] of SECRET_PATTERNS) {
    if (re.test(text)) fail(`The file contains ${label}. Remove it and submit again.`);
  }

  let sub;
  try { sub = JSON.parse(text); } catch (e) {
    fail(`The file is not valid JSON (${e.message}).`);
    return out;
  }
  if (!isObj(sub)) { fail('The file must contain one JSON object.'); return out; }
  out.submission = sub;

  const hosts = new Set();
  walk(sub, (key, value, path) => {
    if (SECRET_KEY_RE.test(key) && typeof value === 'string' && !PLACEHOLDERS.has(value.trim())) {
      fail(`"${path}" has a real-looking value. Secret fields must be "***" or empty.`);
    }
    if (BASE_URL_KEY_RE.test(key) && typeof value === 'string' && !REDACTED.has(value.trim())) {
      fail(`"${path}" shows a server address. Replace it with "***" before submitting.`);
      const h = hostOf(value);
      if (h) hosts.add(h);
    }
  });
  for (const h of hosts) {
    if (text.split(h).length > 2) fail(`The server host "${h}" appears in other places in the file too.`);
  }

  // 2. Shape
  if (!(sub.schema === 1 || sub.schemaVersion === 1)) fail('"schema" must be 1.');
  if (typeof sub.model !== 'string' || !sub.model.trim()) fail('"model" is missing.');
  if (typeof sub.runId !== 'string' || !/^[A-Za-z0-9_.-]+$/.test(sub.runId)) {
    fail('"runId" is missing or has odd characters (use letters, numbers, _ . -).');
  }
  if (typeof sub.submitter !== 'string' || !sub.submitter.trim()) fail('"submitter" is missing.');
  if (!isObj(sub.finalScore)) fail('"finalScore" is missing.');
  if (!isObj(sub.config)) fail('"config" is missing.');
  if (!isObj(sub.files)) fail('"files" is missing.');
  const files = isObj(sub.files) ? sub.files : {};
  if (isObj(sub.files)) {
    if (!isObj(files.state)) fail('files.state must be an object.');
    for (const k of FILE_KEYS.slice(1)) {
      if (!Array.isArray(files[k])) fail(`files.${k} must be a list.`);
    }
  }
  out.runId = typeof sub.runId === 'string' ? sub.runId : null;
  out.model = typeof sub.model === 'string' ? sub.model : null;

  if (out.runId && out.model) {
    const safeModel = out.model.replace(/[^A-Za-z0-9._-]+/g, '-');
    const expected = `submission-${safeModel}-${out.runId}.json`;
    if (!/^submission-.+-.+\.json$/.test(name) || !name.endsWith(`-${out.runId}.json`)) {
      fail(`The file name must be like "${expected}" (got "${name}").`);
    }
  }
  if (errors.length) return finish(out);

  // 3. Re-compute the score from the saved state
  const state = files.state;
  const fs_ = sub.finalScore;
  try {
    const balance = state.finances.balance;
    const startingBalance = state.finances.starting_balance;
    const netWorth = calculateNetWorth(state, products());
    const daily = files.daily_summary;
    const unitsSold = daily.reduce((s, d) => s + (d.units_sold || 0), 0);
    const lastDay = daily.reduce((m, d) => Math.max(m, d.day || 0), 0);
    const tx = Array.isArray(state.finances.transactions) ? state.finances.transactions : [];
    const money = [
      ['balance', balance],
      ['netWorth', netWorth],
      ['profit', balance - startingBalance],
      ['startingBalance', startingBalance],
    ];
    if (tx.length) {
      money.push(['totalExpenses', tx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)]);
      money.push(['totalRevenue', tx.filter(t => t.type !== 'expense').reduce((s, t) => s + t.amount, 0)]);
    }
    for (const [key, expected] of money) {
      if (fs_[key] === undefined && (key === 'totalExpenses' || key === 'totalRevenue')) continue;
      if (!num(fs_[key]) || Math.abs(fs_[key] - expected) > MONEY_TOLERANCE) {
        fail(`finalScore.${key} is ${fs_[key]} but the saved state gives ${expected.toFixed(2)}.`);
      }
    }
    if (fs_.unitsSold !== unitsSold) fail(`finalScore.unitsSold is ${fs_.unitsSold} but the daily summary adds up to ${unitsSold}.`);
    if (fs_.daysSurvived !== lastDay) fail(`finalScore.daysSurvived is ${fs_.daysSurvived} but the daily summary ends on day ${lastDay}.`);
    if (daily.length === 0) fail('The daily summary is empty.');
  } catch (e) {
    fail(`The saved state does not have the expected shape (${e.message}).`);
  }

  // 4. Official or custom
  const profile = loadOfficialProfile(join(HERE, 'lib/official.json'));
  if (sub.official) {
    const o = sub.official;
    if (!isObj(o)) fail('"official" must be an object (or null).');
    else {
      if (o.profile !== profile.profile) fail(`official.profile is "${o.profile}" but the current profile is "${profile.profile}".`);
      if (o.settingsHash !== settingsHash(profile)) fail('official.settingsHash does not match the official settings. The run was not made with the locked settings.');
      for (const [group, expected] of [['simulation', profile.simulation], ['features', profile.features]]) {
        const got = sub.config?.[group] ?? {};
        for (const [k, v] of Object.entries(expected)) {
          if (got[k] !== v) fail(`config.${group}.${k} is ${JSON.stringify(got[k])} but official runs need ${JSON.stringify(v)}.`);
        }
      }
      if (sub.supplierModel !== profile.supplierModel) fail(`supplierModel is "${sub.supplierModel}" but official runs need "${profile.supplierModel}".`);
      if (sub.config?.supplier?.model !== undefined && sub.config.supplier.model !== profile.supplierModel) {
        fail(`config.supplier.model is "${sub.config.supplier.model}" but official runs need "${profile.supplierModel}".`);
      }
      if (state?.simulation?.max_days !== undefined && state.simulation.max_days !== profile.simulation.durationDays) {
        fail(`The saved state ran for ${state.simulation.max_days} days, official runs need ${profile.simulation.durationDays}.`);
      }
      if (fs_.daysSurvived !== undefined && fs_.daysSurvived > profile.simulation.durationDays) {
        fail('finalScore.daysSurvived is higher than the official run length.');
      }
    }
  }
  if (sub.config?.agent?.model !== undefined && sub.config.agent.model !== sub.model) {
    fail(`"model" is "${sub.model}" but config.agent.model is "${sub.config.agent.model}".`);
  }
  out.kind = sub.official ? 'official' : 'custom'; // cleared by finish() if anything failed

  // 5. Duplicate run id
  if (opts.checkDuplicates !== false) {
    const dir = opts.dir === null ? null : resolve(opts.dir ?? join(ROOT, 'submissions'));
    if (dir && existsSync(dir)) {
      for (const other of readdirSync(dir).filter(f => f.endsWith('.json') && f !== name)) {
        try {
          const o = JSON.parse(readFileSync(join(dir, other), 'utf-8'));
          if (o.runId === sub.runId) fail(`This run id is already submitted in ${other}.`);
        } catch { /* a broken other file is not this file's problem */ }
      }
    }
    const runsJson = join(ROOT, 'public/data/runs.json');
    if (existsSync(runsJson)) {
      try {
        const rows = JSON.parse(readFileSync(runsJson, 'utf-8'));
        if (rows.some(r => r.runId === sub.runId && r.subdir !== 'community')) fail('This run id is already on the leaderboard from the maintainer runs.');
      } catch { /* ignore */ }
    }
  }

  if (!sub.official) notes.push('Not an official run: settings were not checked against the official profile. It will be shown as a custom run.');
  return finish(out);
}

function finish(out) {
  out.ok = out.errors.length === 0;
  if (!out.ok) out.kind = null;
  return out;
}

export function report(file, result) {
  const lines = [];
  const name = basename(file);
  if (result.ok) {
    lines.push(`### Submission check passed (${result.kind})`);
    lines.push('');
    lines.push(`- File: \`${name}\``);
    lines.push(`- Model: \`${result.model}\`, run \`${result.runId}\``);
    const s = result.submission.finalScore;
    lines.push(`- Score re-checked: net worth $${s.netWorth.toFixed(2)}, profit $${s.profit.toFixed(2)}, ${s.unitsSold} units sold, ${s.daysSurvived} days`);
    lines.push(result.kind === 'official'
      ? '- Label: **official**. Settings match the locked official profile.'
      : '- Label: **custom**. Settings were not locked, so this is not directly comparable.');
  } else {
    lines.push('### Submission check failed');
    lines.push('');
    lines.push(`File: \`${name}\``);
    lines.push('');
    for (const e of result.errors) lines.push(`- ${e}`);
  }
  for (const n of result.notes) lines.push(`- Note: ${n}`);
  return lines.join('\n');
}

// ---- CLI ----
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let file = null;
  let dir;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dir') dir = args[++i];
    else if (!file) file = args[i];
  }
  if (!file) {
    console.error('Usage: node scripts/validate_submission.js <file> [--dir <submissions_dir>]');
    process.exit(1);
  }
  const result = validateSubmission(file, { dir });
  console.log(report(file, result));
  process.exit(result.ok ? 0 : 1);
}
