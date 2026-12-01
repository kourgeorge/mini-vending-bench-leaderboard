import styles from './SourceBadge.module.css';

// Small label next to a model name. source comes from leaderboard.json:
//   'verified'  = at least one run made by the maintainer
//   'community' = only runs submitted by other people
export default function SourceBadge({ source }) {
  if (source !== 'community' && source !== 'verified') return null;
  const title = source === 'verified'
    ? 'Runs made by the maintainer'
    : 'Only runs submitted by the community. Checked automatically, not re-run by the maintainer.';
  return (
    <span className={`${styles.badge} ${source === 'verified' ? styles.verified : styles.community}`} title={title}>
      {source}
    </span>
  );
}
