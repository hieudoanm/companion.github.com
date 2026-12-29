'use client';

import { type FC, useEffect, useMemo, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import CiBadge from '@/components/CiBadge';
import DashboardTabs from '@/components/DashboardTabs';
import GitHubGate from '@/components/GitHubGate';
import SearchInput from '@/components/SearchInput';
import {
  clearGithubCache,
  clearToken,
  checkStateOf,
  ghGraphqlCached,
  type RepoNode,
  type ViewerReposResponse,
} from '@/lib/github';

const REPOS_QUERY = `query {
  viewer {
    repositories(first: 100, orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        nameWithOwner
        url
        homepageUrl
        isPrivate
        stargazerCount
        forkCount
        issues(states: OPEN) { totalCount }
        pullRequests(states: OPEN) { totalCount }
        defaultBranchRef {
          target { ... on Commit { statusCheckRollup { state } } }
        }
      }
    }
  }
}`;

const SkeletonBar: FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`skeleton h-3 rounded ${className}`} />
);

const ReposSkeleton: FC = () => (
  <div className="rounded-box border-base-300 overflow-x-auto border">
    <table className="table-xs table">
      <thead>
        <tr>
          <th>Repository</th>
          <th>Site</th>
          <th className="text-right">★</th>
          <th className="text-right">Forks</th>
          <th className="text-right">Issues</th>
          <th className="text-right">PRs</th>
          <th>Visibility</th>
          <th>CI</th>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: 8 }, (_, i) => (
          <tr key={i}>
            <td>
              <SkeletonBar className="w-40" />
            </td>
            <td>
              <SkeletonBar className="w-14" />
            </td>
            <td>
              <SkeletonBar className="w-8" />
            </td>
            <td className="text-right">
              <SkeletonBar className="ml-auto w-6" />
            </td>
            <td className="text-right">
              <SkeletonBar className="ml-auto w-6" />
            </td>
            <td className="text-right">
              <SkeletonBar className="ml-auto w-6" />
            </td>
            <td className="text-right">
              <SkeletonBar className="ml-auto w-6" />
            </td>
            <td>
              <SkeletonBar className="w-10" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const DashboardPage: FC = () => {
  const [repos, setRepos] = useState<RepoNode[] | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    ghGraphqlCached<ViewerReposResponse>('repos', REPOS_QUERY)
      .then((res) => {
        if (res.errors?.length) throw new Error(res.errors[0].message);
        if (!cancelled) {
          const nodes = (
            (res.data?.viewer.repositories.nodes ?? []).filter(
              Boolean
            ) as RepoNode[]
          ).sort(
            (a, b) =>
              b.stargazerCount - a.stargazerCount ||
              a.nameWithOwner.localeCompare(b.nameWithOwner)
          );
          setRepos(nodes);
          setRefreshing(false);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(String(e instanceof Error ? e.message : e));
          setRefreshing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const refresh = () => {
    clearGithubCache();
    setRepos(null);
    setError('');
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
  };

  const filteredRepos = useMemo(() => {
    if (!repos) return null;
    const q = query.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter((repo) =>
      [
        repo.nameWithOwner,
        repo.homepageUrl ?? '',
        repo.isPrivate ? 'private' : 'public',
      ].some((value) => value.toLowerCase().includes(q))
    );
  }, [repos, query]);

  return (
    <GitHubGate>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Dashboard</h1>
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

        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search repositories"
          placeholder="Search repositories, sites, visibility…"
        />

        {error && <div className="alert alert-error alert-sm">{error}</div>}
        {!repos && !error && <ReposSkeleton />}
        {filteredRepos?.length === 0 && (
          <p className="text-base-content/60 text-sm">
            {repos?.length === 0
              ? 'No repositories.'
              : `No repositories match “${query}”.`}
          </p>
        )}

        {filteredRepos && filteredRepos.length > 0 && (
          <div className="rounded-box border-base-300 overflow-x-auto border">
            <table className="table-xs table">
              <thead>
                <tr>
                  <th>Repository</th>
                  <th>Site</th>
                  <th className="text-right">★</th>
                  <th className="text-right">Forks</th>
                  <th className="text-right">Issues</th>
                  <th className="text-right">PRs</th>
                  <th>Visibility</th>
                  <th>CI</th>
                </tr>
              </thead>
              <tbody>
                {filteredRepos.map((r) => (
                  <tr key={r.nameWithOwner} className="hover">
                    <td>
                      <span className="inline-flex items-center gap-1.5">
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="link link-hover font-mono">
                          {r.nameWithOwner}
                        </a>
                      </span>
                    </td>
                    <td>
                      {r.homepageUrl ? (
                        <a
                          href={r.homepageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="link link-hover"
                          title={`Site: ${r.homepageUrl}`}>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 16 16"
                            fill="currentColor"
                            className="text-primary size-4"
                            aria-hidden="true">
                            <path d="M7.775 3.275a.75.75 0 0 0 1.06 1.06l1.25-1.25a2 2 0 1 1 2.83 2.83l-2 2a2 2 0 0 1-2.83 0 .75.75 0 0 0-1.06 1.06 3.5 3.5 0 0 0 4.95 0l2-2a3.5 3.5 0 0 0-4.95-4.95l-1.25 1.25Zm-4.69 9.64a2 2 0 0 1 0-2.83l2-2a2 2 0 0 1 2.83 0 .75.75 0 0 0 1.06-1.06 3.5 3.5 0 0 0-4.95 0l-2 2a3.5 3.5 0 0 0 4.95 4.95l1.25-1.25a.75.75 0 0 0-1.06-1.06l-1.25 1.25a2 2 0 0 1-2.83 0Z" />
                          </svg>
                        </a>
                      ) : (
                        <span className="text-base-content/30">—</span>
                      )}
                    </td>
                    <td className="text-right tabular-nums">
                      {r.stargazerCount}
                    </td>
                    <td className="text-right tabular-nums">{r.forkCount}</td>
                    <td className="text-right tabular-nums">
                      {r.issues.totalCount}
                    </td>
                    <td className="text-right tabular-nums">
                      {r.pullRequests.totalCount}
                    </td>
                    <td>
                      <span
                        className={`badge badge-xs ${
                          r.isPrivate ? 'badge-warning' : 'badge-success'
                        }`}
                        title={
                          r.isPrivate
                            ? 'Private repository'
                            : 'Public repository'
                        }>
                        {r.isPrivate ? 'Private' : 'Public'}
                      </span>
                    </td>
                    <td>
                      <CiBadge state={checkStateOf(r)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </GitHubGate>
  );
};

export default DashboardPage;
