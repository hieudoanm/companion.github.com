import type { FC } from 'react';
import type { CheckState } from '@/lib/github';

const CI_META: Record<string, { label: string; cls: string }> = {
  SUCCESS: { label: 'CI ✓', cls: 'badge-success' },
  FAILURE: { label: 'CI ✗', cls: 'badge-error' },
  ERROR: { label: 'CI ✗', cls: 'badge-error' },
  ACTION_REQUIRED: { label: 'CI !', cls: 'badge-warning' },
  PENDING: { label: 'CI …', cls: 'badge-warning' },
  EXPECTED: { label: 'CI …', cls: 'badge-warning' },
};

const CiBadge: FC<{ state: CheckState | null }> = ({ state }) => {
  if (!state) return <span className="text-base-content/30">—</span>;
  const meta = CI_META[state] ?? { label: `CI ${state}`, cls: 'badge-ghost' };
  return <span className={`badge badge-sm ${meta.cls}`}>{meta.label}</span>;
};

export default CiBadge;
