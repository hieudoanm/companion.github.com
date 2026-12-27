'use client';

import { type FC, useEffect, useMemo, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import DashboardTabs from '@/components/DashboardTabs';
import GitHubGate from '@/components/GitHubGate';
import SearchInput from '@/components/SearchInput';
import { clearGithubCache, clearToken, ghRest } from '@/lib/github';

interface UserRepo {
  full_name: string;
  private: boolean;
}

interface WorkflowRun {
  id: number;
  name: string;
  display_title: string;
  status: string;
  html_url: string;
  created_at: string;
  head_branch: string;
  event: string;
  run_attempt: number;
}

interface RunListResponse {
  workflow_runs: WorkflowRun[];
}

interface RunEntry extends WorkflowRun {
  repo: string;
  /** runner label -> job count, e.g. { "macos-latest": 8 } */
  runners: Record<string, number>;
}

interface JobsResponse {
  jobs: { labels: string[] }[];
}

const ACTIVE_STATUSES = new Set([
  'queued',
  'in_progress',
  'waiting',
  'requested',
  'pending',
]);

const CONCURRENCY_LIMITS: [string, string, string, string, string][] = [
  ['GitHub Free', '20', 'shared', 'shared', '5'],
  ['GitHub Pro', '40', 'shared', 'shared', '5'],
  ['GitHub Team', '60', 'shared', 'shared', '5'],
  ['GitHub Enterprise', '500', 'shared', 'shared', '50'],
];

const ActionsSkeleton: FC = () => (
  <div className="space-y-1.5">
    {Array.from({ length: 6 }, (_, i) => (
      <div
        key={i}
        className="rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2">
        <div className="skeleton h-5 w-16 rounded" />
        <div className="skeleton h-3 flex-1 rounded" />
        <div className="skeleton hidden h-3 w-40 rounded sm:block" />
        <div className="skeleton h-6 w-20 rounded" />
      </div>
    ))}
  </div>
);

const statusBadge = (status: string): string => {
  if (status === 'in_progress') return 'badge-info';
  if (status === 'queued' || status === 'waiting') return 'badge-warning';
  return 'badge-ghost';
};

const statusLabel = (status: string): string =>
  status === 'in_progress' ? 'running' : status;

const timeAgo = (iso: string): string => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.floor(s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

const chunk = <T,>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

const ActionsPage: FC = () => {
  const [runs, setRuns] = useState<RunEntry[] | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const repos = await ghRest<UserRepo[]>(
          '/user/repos?per_page=100&sort=pushed&direction=desc&affiliation=owner'
        );
        const entries: RunEntry[] = [];
        // ~8 repos in parallel keeps us well under secondary rate limits
        for (const batch of chunk(repos, 8)) {
          const lists = await Promise.all(
            batch.map((r) =>
              ghRest<RunListResponse>(
                `/repos/${r.full_name}/actions/runs?per_page=15`
              )
                .then((res) =>
                  (res.workflow_runs ?? [])
                    .filter((run) => ACTIVE_STATUSES.has(run.status))
                    .map((run) => ({
                      ...run,
                      repo: r.full_name,
                      runners: {},
                    }))
                )
                .catch(() => [] as RunEntry[])
            )
          );
          for (const list of lists) entries.push(...list);
          if (cancelled) return;
        }
        // runner labels per run (which OS pool the jobs draw from)
        await Promise.all(
          entries.map(async (run) => {
            try {
              const res = await ghRest<JobsResponse>(
                `/repos/${run.repo}/actions/runs/${run.id}/jobs?per_page=100`
              );
              const counts: Record<string, number> = {};
              for (const job of res.jobs ?? []) {
                for (const label of job.labels ?? []) {
                  counts[label] = (counts[label] ?? 0) + 1;
                }
              }
              run.runners = counts;
            } catch {
              run.runners = {};
            }
          })
        );
        entries.sort((a, b) => b.created_at.localeCompare(a.created_at));
        if (!cancelled) {
          setRuns(entries);
          setRefreshing(false);
        }
      } catch (e) {
        if (!cancelled) {
          setError(String(e instanceof Error ? e.message : e));
          setRefreshing(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const refresh = () => {
    clearGithubCache();
    setError('');
    setRuns(null);
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
  };

  const filteredRuns = useMemo(() => {
    if (!runs) return null;
    const q = query.trim().toLowerCase();
    if (!q) return runs;
    return runs.filter((run) =>
      [
        run.repo,
        run.name,
        run.display_title,
        run.head_branch,
        run.event,
        run.status,
        statusLabel(run.status),
        ...Object.keys(run.runners),
      ].some((value) => value.toLowerCase().includes(q))
    );
  }, [runs, query]);

  const runGroups = useMemo(() => {
    const groups = new Map<string, RunEntry[]>();
    for (const run of filteredRuns ?? []) {
      const repo = run.repo || '(unknown repository)';
      groups.set(repo, [...(groups.get(repo) ?? []), run]);
    }
    return [...groups.entries()].sort(([left], [right]) =>
      left.localeCompare(right)
    );
  }, [filteredRuns]);

  const running =
    filteredRuns?.filter((r) => r.status === 'in_progress').length ?? 0;
  const queued =
    filteredRuns?.filter((r) => r.status !== 'in_progress').length ?? 0;
  const macosJobs =
    filteredRuns?.reduce(
      (sum, r) =>
        sum +
        Object.entries(r.runners).reduce(
          (s, [label, n]) => s + (label.startsWith('macos') ? n : 0),
          0
        ),
      0
    ) ?? 0;

  return (
    <GitHubGate>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Actions</h1>
          <div className="flex items-center gap-2">
            <DashboardTabs />
            <button
              className="btn btn-ghost btn-square btn-xs"
              onClick={refresh}
              title="Refresh"
              aria-label="Refresh">
              <LuRefreshCw
                className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              />
            </button>
            <button
              className="btn btn-ghost btn-xs"
              onClick={() => {
                clearToken();
                window.location.reload();
              }}
              title="Forget stored token">
              Reset token
            </button>
          </div>
        </div>
        <p className="text-base-content/50 text-xs">
          Queued and running workflow runs across repositories you own
        </p>

        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search workflow runs"
          placeholder="Search repository, workflow, branch, event, runner…"
        />

        {error && <div className="alert alert-error alert-sm">{error}</div>}
        {!runs && !error && <ActionsSkeleton />}
        {runs?.length === 0 && (
          <p className="text-base-content/60 text-sm">
            No queued or running workflow runs.
          </p>
        )}
        {runs && runs.length > 0 && filteredRuns?.length === 0 && (
          <p className="text-base-content/60 text-sm">
            No workflow runs match “{query}”.
          </p>
        )}

        {filteredRuns && filteredRuns.length > 0 && (
          <>
            <p className="text-base-content/50 text-xs">
              {running} running · {queued} queued · {macosJobs} macOS job
              {macosJobs === 1 ? '' : 's'} (free tier cap: 5)
            </p>
            <div className="space-y-4">
              {runGroups.map(([repo, repoRuns]) => (
                <div key={repo} className="space-y-1.5">
                  <div className="text-base-content/50 flex items-center gap-2 px-1 pt-2 text-xs font-medium">
                    <span className="truncate font-mono">{repo}</span>
                    <span className="badge badge-ghost badge-xs">
                      {repoRuns.length} run{repoRuns.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="border-base-300 ml-3 space-y-1.5 border-l-2 pl-3">
                    {repoRuns.map((run) => (
                      <a
                        key={`${run.repo}-${run.id}`}
                        href={run.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-box border-base-300 bg-base-100 hover:border-primary/50 flex items-center gap-3 border px-3 py-2 transition-colors">
                        <span
                          className={`badge badge-sm ${statusBadge(run.status)}`}>
                          {run.status === 'in_progress' && (
                            <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                          )}
                          {statusLabel(run.status)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm">
                          {run.name}
                          <span className="text-base-content/60">
                            {' '}
                            · {run.display_title}
                          </span>
                        </span>
                        <span className="text-base-content/50 hidden text-xs sm:inline">
                          {run.head_branch} · {run.event}
                          {run.run_attempt > 1 &&
                            ` · attempt ${run.run_attempt}`}
                        </span>
                        <span className="hidden items-center gap-1 md:flex">
                          {Object.entries(run.runners)
                            .sort(([a], [b]) => a.localeCompare(b))
                            .map(([label, count]) => (
                              <span
                                key={label}
                                className={`badge badge-xs ${
                                  label.startsWith('macos')
                                    ? 'badge-secondary'
                                    : 'badge-ghost'
                                }`}
                                title={`${count} job(s) on ${label}`}>
                                {label.replace('-latest', '')}
                                {count > 1 && ` ×${count}`}
                              </span>
                            ))}
                        </span>
                        <span className="text-base-content/50 text-xs">
                          {timeAgo(run.created_at)}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="rounded-box border-base-300 border p-4">
          <h2 className="text-sm font-semibold">
            Concurrent job limits (GitHub-hosted runners)
          </h2>
          <p className="text-base-content/60 mt-1 text-xs">
            Account-wide cap on jobs running at once. Linux and Windows jobs
            draw from the total pool with no separate sub-limit; macOS has its
            own smaller cap — e.g. on Free you can run 20 jobs but at most 5 of
            them on macOS runners.
          </p>
          <table className="mt-3 w-full text-xs">
            <thead>
              <tr className="text-base-content/50 text-left">
                <th className="py-1 pr-4 font-medium">Plan</th>
                <th className="py-1 pr-4 font-medium">Total jobs</th>
                <th className="py-1 pr-4 font-medium">Linux jobs</th>
                <th className="py-1 pr-4 font-medium">Windows jobs</th>
                <th className="py-1 font-medium">macOS jobs</th>
              </tr>
            </thead>
            <tbody>
              {CONCURRENCY_LIMITS.map(
                ([plan, total, linux, windows, macos]) => (
                  <tr key={plan} className="border-base-300 border-t">
                    <td className="py-1.5 pr-4">{plan}</td>
                    <td className="py-1.5 pr-4 font-mono">{total}</td>
                    <td className="text-base-content/50 py-1.5 pr-4">
                      {linux}
                    </td>
                    <td className="text-base-content/50 py-1.5 pr-4">
                      {windows}
                    </td>
                    <td className="py-1.5 font-mono">{macos}</td>
                  </tr>
                )
              )}
            </tbody>
          </table>
          <p className="text-base-content/40 mt-3 text-xs">
            Source:{' '}
            <a
              className="link"
              href="https://docs.github.com/en/actions/reference/limits"
              target="_blank"
              rel="noreferrer">
              GitHub Docs — Actions limits
            </a>{' '}
            · limits are account-wide across all repositories and can be raised
            via a support ticket.
          </p>
        </div>
      </div>
    </GitHubGate>
  );
};

export default ActionsPage;
