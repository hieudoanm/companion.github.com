'use client';

import { type FC, useEffect, useState } from 'react';
import CiBadge from '@/components/CiBadge';
import DashboardTabs from '@/components/DashboardTabs';
import GitHubGate from '@/components/GitHubGate';
import {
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
          <th className="text-right">★</th>
          <th className="text-right">Forks</th>
          <th className="text-right">Issues</th>
          <th className="text-right">PRs</th>
          <th>CI</th>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: 8 }, (_, i) => (
          <tr key={i}>
            <td>
              <SkeletonBar className="w-40" />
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
        }
      })
      .catch((e) => {
        if (!cancelled) setError(String(e instanceof Error ? e.message : e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <GitHubGate>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <div className="flex items-center gap-2">
            <DashboardTabs />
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

        {error && <div className="alert alert-error alert-sm">{error}</div>}
        {!repos && !error && <ReposSkeleton />}

        {repos && (
          <div className="rounded-box border-base-300 overflow-x-auto border">
            <table className="table-xs table">
              <thead>
                <tr>
                  <th>Repository</th>
                  <th className="text-right">★</th>
                  <th className="text-right">Forks</th>
                  <th className="text-right">Issues</th>
                  <th className="text-right">PRs</th>
                  <th>CI</th>
                </tr>
              </thead>
              <tbody>
                {repos.map((r) => (
                  <tr key={r.nameWithOwner} className="hover">
                    <td>
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="link link-hover font-mono">
                        {r.nameWithOwner}
                      </a>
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
