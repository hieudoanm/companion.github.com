import type { RepoRef } from '@/features/repo-tools/repo';

export type CiState =
  'passing' | 'failing' | 'running' | 'neutral' | 'none' | 'unknown';

export interface WorkflowRun {
  status?: string;
  conclusion?: string | null;
  head_branch?: string;
}

export interface BadgeMeta {
  label: string;
  color: string;
}

const FAILING = new Set([
  'failure',
  'timed_out',
  'action_required',
  'startup_failure',
]);
const NEUTRAL = new Set(['cancelled', 'skipped', 'stale', 'neutral']);

/** Map a GitHub Actions workflow run to a coarse CI state. */
export const stateFromRun = (run: WorkflowRun | null | undefined): CiState => {
  if (!run) {
    return 'none';
  }
  if (run.status && run.status !== 'completed') {
    return 'running';
  }
  const conclusion = run.conclusion ?? '';
  if (conclusion === 'success') {
    return 'passing';
  }
  if (FAILING.has(conclusion)) {
    return 'failing';
  }
  if (NEUTRAL.has(conclusion)) {
    return 'neutral';
  }
  return 'unknown';
};

// Default-branch names tried before the displayed branch, so the badge
// reflects the repo's mainline CI rather than whatever ref happens to be open.
const DEFAULT_BRANCHES = ['master', 'main'];

/**
 * Pick the most relevant run from a `workflow_runs` list: prefer the newest
 * run on a default branch (`master`/`main`), then the run on `branch` (the
 * branch shown in the repo header), else the newest run overall.
 */
export const pickRun = (
  runs: WorkflowRun[],
  branch?: string | null
): WorkflowRun | null => {
  if (runs.length === 0) {
    return null;
  }
  const candidates = [...DEFAULT_BRANCHES];
  if (branch && !candidates.includes(branch)) {
    candidates.push(branch);
  }
  for (const name of candidates) {
    const match = runs.find((run) => run.head_branch === name);
    if (match) {
      return match;
    }
  }
  return runs[0];
};

export const badgeMeta = (state: CiState): BadgeMeta => {
  switch (state) {
    case 'passing':
      return { label: 'passing', color: '#1a7f37' };
    case 'failing':
      return { label: 'failing', color: '#cf222e' };
    case 'running':
      return { label: 'running', color: '#bf8700' };
    case 'neutral':
      return { label: 'idle', color: '#59636e' };
    case 'none':
      return { label: 'no checks', color: '#59636e' };
    default:
      return { label: '?', color: '#59636e' };
  }
};

export const workflowRunsUrl = (ref: RepoRef, perPage = 30): string =>
  `https://api.github.com/repos/${ref.owner}/${ref.name}/actions/runs?per_page=${perPage}`;
