// Static data helpers. All data lives in public/data/ as plain JSON files.
// BASE_URL is "/mini-vending-bench-leaderboard/" in production (see vite.config.js).
export const BASE = import.meta.env.BASE_URL;

export function dataUrl(path) {
  return `${BASE}data/${path}`;
}

export async function fetchData(path, fallback) {
  const res = await fetch(dataUrl(path));
  if (!res.ok) {
    if (fallback !== undefined) return fallback;
    throw new Error(`Could not load ${path} (${res.status})`);
  }
  try {
    return await res.json();
  } catch (e) {
    if (fallback !== undefined) return fallback;
    throw e;
  }
}

export function runPath(subdir, runId, file) {
  return `runs/${subdir}/${runId}/${file}.json`;
}
