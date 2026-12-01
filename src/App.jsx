import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import RunBrowser from './components/RunBrowser.jsx';
import RunDashboard from './components/RunDashboard.jsx';
import Compare from './components/Compare.jsx';
import Leaderboard from './components/Leaderboard.jsx';
import Submit from './components/Submit.jsx';
import { fetchData, BASE } from './api.js';
import styles from './App.module.css';

// Hash routing keeps page refresh working on GitHub Pages:
//   #/                       home (leaderboard)
//   #/runs                   all runs
//   #/run/<subdir>/<runId>   one run
//   #/submit                 how to submit a run
function parseHash() {
  const parts = window.location.hash.split('?')[0].replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'runs') return { page: 'runs' };
  if (parts[0] === 'submit') return { page: 'submit' };
  if (parts[0] === 'compare') {
    const q = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const models = (q.get('m') || '').split(',').filter(Boolean).slice(0, 4);
    return { page: 'compare', models };
  }
  if (parts[0] === 'run' && parts.length >= 3) return { page: 'run', subdir: parts[1], runId: parts[2] };
  return { page: 'home' };
}

function useHashRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const onChange = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

function HeroStats() {
  const { data = [] } = useQuery({
    queryKey: ['leaderboard'],
    queryFn: () => fetchData('leaderboard.json', []),
  });

  const totalRuns = data.reduce((s, m) => s + m.runs, 0);
  const modelCount = data.length;
  const bestNetWorth = data.length > 0
    ? Math.max(...data.map(m => m.avgNetWorth ?? 0))
    : null;

  return (
    <div className={styles.heroStats}>
      <div className={styles.heroStat}>
        <span className={styles.heroStatNum}>{modelCount}</span>
        <span className={styles.heroStatLabel}>Models Tested</span>
      </div>
      <div className={styles.heroStat}>
        <span className={styles.heroStatNum}>{totalRuns}</span>
        <span className={styles.heroStatLabel}>Total Runs</span>
      </div>
      <div className={styles.heroStat}>
        <span className={styles.heroStatNum}>
          {bestNetWorth != null ? `$${bestNetWorth.toFixed(0)}` : '—'}
        </span>
        <span className={styles.heroStatLabel}>Best Net Worth</span>
      </div>
      <div className={styles.heroStat}>
        <span className={styles.heroStatNum}>30</span>
        <span className={styles.heroStatLabel}>Day Simulation</span>
      </div>
    </div>
  );
}

export default function App() {
  const route = useHashRoute();
  const page = route.page;

  const { data: allRuns = [] } = useQuery({
    queryKey: ['runs'],
    queryFn: () => fetchData('runs.json', []),
  });

  function setPage(p) {
    window.location.hash = p === 'home' ? '#/' : `#/${p}`;
  }

  function setCompareModels(models) {
    window.location.hash = `#/compare${models.length ? `?m=${models.map(encodeURIComponent).join(',')}` : ''}`;
  }

  function handleSelectRun(run) {
    window.location.hash = `#/run/${encodeURIComponent(run.subdir)}/${encodeURIComponent(run.runId)}`;
  }

  const selectedRun = page === 'run'
    ? (allRuns.find(r => r.subdir === route.subdir && r.runId === route.runId)
        ?? { subdir: route.subdir, runId: route.runId, status: 'completed', model: null })
    : null;

  return (
    <div className={styles.page}>
      {/* ── Nav ── */}
      <nav className={styles.nav}>
        <div className={styles.navInner}>
          <a className={styles.navLogo} href="#" onClick={e => { e.preventDefault(); setPage('home'); }}>
            <span className={styles.navLogoIcon}>🏪</span>
            <span className={styles.navLogoText}>Mini Vending Bench</span>
          </a>

          <div className={styles.navLinks}>
            <a
              href="#"
              className={`${styles.navLink} ${page === 'home' ? styles.navLinkActive : ''}`}
              onClick={e => { e.preventDefault(); setPage('home'); }}
            >Home</a>
            <a
              href="#"
              className={`${styles.navLink} ${page === 'runs' ? styles.navLinkActive : ''}`}
              onClick={e => { e.preventDefault(); setPage('runs'); }}
            >Runs</a>
            <a
              href="#/compare"
              className={`${styles.navLink} ${page === 'compare' ? styles.navLinkActive : ''}`}
              onClick={e => { e.preventDefault(); setPage('compare'); }}
            >Compare</a>
            <a
              href="#/submit"
              className={`${styles.navLink} ${page === 'submit' ? styles.navLinkActive : ''}`}
              onClick={e => { e.preventDefault(); setPage('submit'); }}
            >Run your model</a>
            <div className={styles.navDivider} />
            <a
              className={styles.navLink}
              href={`${BASE}benchmark.html`}
              target="_blank"
              rel="noreferrer"
            >📄 Docs</a>
          </div>
        </div>
      </nav>

      {/* ── Home: Hero + Leaderboard ── */}
      {page === 'home' && (
        <>
          <section className={styles.hero}>
            <div className={styles.container}>
              <div className={styles.heroBadge}>
                <span className={styles.heroBadgeDot} />
                Open Benchmark
              </div>
              <h1 className={styles.heroTitle}>
                Can your AI run<br />a vending machine?
              </h1>
              <p className={styles.heroSub}>
                A 30-day agentic benchmark that puts AI models in charge of a real
                vending machine business — ordering stock, setting prices, managing
                cash flow, and surviving the market.
              </p>
              <div className={styles.heroCta}>
                <button
                  className={styles.ctaPrimary}
                  onClick={() => setPage('runs')}
                >View All Runs</button>
                <a
                  className={styles.ctaSecondary}
                  href={`${BASE}benchmark.html`}
                  target="_blank"
                  rel="noreferrer"
                >Read the Docs →</a>
                <a
                  className={styles.ctaSecondary}
                  href="#/submit"
                  onClick={e => { e.preventDefault(); setPage('submit'); }}
                >Add your model</a>
              </div>
              <HeroStats />
            </div>
          </section>

          <section className={styles.leaderboardSection}>
            <div className={styles.containerWide}>
              <Leaderboard embedded onSelectRun={handleSelectRun} />
            </div>
          </section>

          <footer className={styles.footer}>
            <div className={`${styles.container} ${styles.footerInner}`}>
              <span className={styles.footerLogo}>🏪 Mini Vending Bench</span>
              <span className={styles.footerRight}>
                An agentic AI benchmark ·{' '}
                <a href={`${BASE}benchmark.html`} target="_blank" rel="noreferrer">Docs</a>
              </span>
            </div>
          </footer>
        </>
      )}

      {/* ── Runs sub-page ── */}
      {page === 'runs' && (
        <main className={styles.subPage}>
          <div className={styles.subPageContent}>
            <RunBrowser onSelect={handleSelectRun} />
          </div>
        </main>
      )}

      {page === 'compare' && (
        <main className={styles.subPage}>
          <div className={styles.subPageContent}>
            <Compare selected={route.models} onChange={setCompareModels} onSelectRun={handleSelectRun} />
          </div>
        </main>
      )}

      {page === 'submit' && (
        <main className={styles.subPage}>
          <div className={styles.subPageContent}>
            <Submit />
          </div>
        </main>
      )}

      {/* ── Run detail sub-page ── */}
      {page === 'run' && selectedRun && (
        <main className={styles.subPage}>
          <div className={styles.subPageContent}>
            <RunDashboard
              subdir={selectedRun.subdir}
              runId={selectedRun.runId}
              status={selectedRun.status}
              model={selectedRun.model}
            />
          </div>
        </main>
      )}
    </div>
  );
}
