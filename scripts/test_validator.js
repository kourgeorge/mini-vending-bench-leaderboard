#!/usr/bin/env node
// Small self-check for the submission validator. Run: npm test
// Uses the fake fixture in test/fixtures/ and edited copies in a temp folder.
import { readFileSync, writeFileSync, mkdtempSync, readdirSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { validateSubmission } from './validate_submission.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixtureDir = join(ROOT, 'test/fixtures');
const name = readdirSync(fixtureDir).find(f => f.startsWith('submission-') && f.endsWith('.json'));
const good = JSON.parse(readFileSync(join(fixtureDir, name), 'utf-8'));
const tmp = mkdtempSync(join(tmpdir(), 'vtest-'));

function check(label, mutate, expectOk, expectText) {
  const sub = structuredClone(good);
  mutate(sub);
  const f = join(tmp, name);
  writeFileSync(f, JSON.stringify(sub));
  const r = validateSubmission(f, { dir: null });
  const text = r.errors.join(' | ');
  const pass = r.ok === expectOk && (!expectText || text.includes(expectText));
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${r.ok ? ` (${r.kind})` : ` -> ${text}`}`);
  return pass;
}

const results = [
  check('fixture passes as official', () => {}, true),
  check('edited netWorth fails', s => { s.finalScore.netWorth += 100; }, false, 'finalScore.netWorth'),
  check('edited unitsSold fails', s => { s.finalScore.unitsSold += 1; }, false, 'unitsSold'),
  check('api key string fails', s => { s.files.messages.push({ role: 'x', content: 'key sk-abcdefghijklmnopqrstuvwxyz123456' }); }, false, 'API key'),
  check('real apiKey value fails', s => { s.config.agent.apiKey = 'abcdefghij'; }, false, 'apiKey'),
  check('base URL fails', s => { s.config.agent.baseURL = 'https://llm.example.org'; }, false, 'baseURL'),
  check('wrong settings hash fails', s => { s.official.settingsHash = 'abc'; }, false, 'settingsHash'),
  check('changed duration fails as official', s => { s.config.simulation.durationDays = 20; }, false, 'durationDays'),
  check('not official passes as custom', s => { s.official = null; s.config.simulation.durationDays = 20; }, true),
];
process.exit(results.every(Boolean) ? 0 : 1);
