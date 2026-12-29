'use client';

import { type FC, useEffect, useMemo, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import CiBadge from '@/components/CiBadge';
import DashboardTabs from '@/components/DashboardTabs';
import GitHubGate from '@/components/GitHubGate';
import SearchInput from '@/components/SearchInput';
import {
  checkStateOf,
  clearGithubCache,
  clearToken,
  ghGraphqlCached,
  ghRest,
  type PullNode,
  type PullSearchResponse,
} from '@/lib/github';

const PULLS_QUERY = `query($q: String!, $after: String) {
  viewer { login }
  search(query: $q, type: ISSUE, first: 50, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on PullRequest {
        number
        title
        url
        isDraft
        mergeable
        reviewDecision
        updatedAt
        author { login }
        repository { nameWithOwner }
        headRefName
        baseRefName
        commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
      }
    }
  }
}`;

interface MergeResult {
  ok: boolean;
  msg: string;
}

const PullsSkeleton: FC = () => (
  <div className="space-y-1.5">
    {Array.from({ length: 6 }, (_, i) => (
      <div
        key={i}
        className="rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2">
        <div className="skeleton h-5 w-12 rounded" />
        <div className="skeleton h-3 flex-1 rounded" />
        <div className="skeleton hidden h-3 w-32 rounded sm:block" />
        <div className="skeleton h-6 w-20 rounded" />
      </div>
    ))}
  </div>
);

const PullsPage: FC = () => {
  const [pulls, setPulls] = useState<PullNode[] | null>(null);
  const [error, setError] = useState('');
  const [merging, setMerging] = useState<{ repo: string; num: number } | null>(
    null
  );
  const [results, setResults] = useState<Record<string, MergeResult>>({});
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [endCursor, setEndCursor] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const cursor = cursors[page] ?? null;

  useEffect(() => {
    let cancelled = false;
    ghGraphqlCached<PullSearchResponse>(
      `pulls:${cursor ?? 'first'}`,
      PULLS_QUERY,
      {
        q: 'is:pr is:open user:@me',
        after: cursor,
      }
    )
      .then((res) => {
        if (res.errors?.length) throw new Error(res.errors[0].message);
        if (!cancelled) {
          setPulls(
            (res.data?.search.nodes ?? []).filter(Boolean) as PullNode[]
          );
          setHasNext(res.data?.search.pageInfo.hasNextPage ?? false);
          setEndCursor(res.data?.search.pageInfo.endCursor ?? null);
          setRefreshing(false);
          const login = res.data?.viewer.login;
          if (login) {
            ghRest<{ total_count: number }>(
              `/search/issues?q=${encodeURIComponent(`is:pr is:open user:${login}`)}&per_page=1`
            )
              .then((r) => {
                if (!cancelled) setTotalCount(r.total_count);
              })
              .catch(() => {});
          }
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
  }, [cursor, refreshKey]);

  const refresh = () => {
    clearGithubCache();
    setCursors([null]);
    setPage(0);
    setError('');
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
  };

  const prKey = (pr: PullNode) => `${pr.repository.nameWithOwner}#${pr.number}`;

  const squashMerge = async (pr: PullNode) => {
    const key = prKey(pr);
    setMerging({ repo: pr.repository.nameWithOwner, num: pr.number });
    setResults((r) => ({ ...r, [key]: { ok: false, msg: '…' } }));
    const [owner, repo] = pr.repository.nameWithOwner.split('/');
    try {
      const res = await ghRest<{ merged: boolean; message: string }>(
        `/repos/${owner}/${repo}/pulls/${pr.number}/merge`,
        { method: 'PUT', body: JSON.stringify({ merge_method: 'squash' }) }
      );
      setResults((r) => ({
        ...r,
        [key]: { ok: res.merged, msg: res.merged ? 'merged' : res.message },
      }));
      if (res.merged) {
        clearGithubCache();
        setLeaving((s) => new Set(s).add(key));
        setTimeout(() => {
          setPulls((ps) => ps?.filter((p) => prKey(p) !== key) ?? null);
          setLeaving((s) => {
            const next = new Set(s);
            next.delete(key);
            return next;
          });
        }, 350);
      }
    } catch (e) {
      setResults((r) => ({
        ...r,
        [key]: { ok: false, msg: String(e instanceof Error ? e.message : e) },
      }));
    } finally {
      setMerging(null);
    }
  };

  const filteredPulls = useMemo(() => {
    if (!pulls) return null;
    const q = query.trim().toLowerCase();
    if (!q) return pulls;
    return pulls.filter((pr) =>
      [
        pr.title,
        pr.repository.nameWithOwner,
        String(pr.number),
        `#${pr.number}`,
        pr.author?.login ?? '',
        pr.headRefName,
        pr.baseRefName,
        pr.isDraft ? 'draft' : '',
      ].some((value) => value.toLowerCase().includes(q))
    );
  }, [pulls, query]);

  // PRs sharing a head branch name render as one group.
  const groups = useMemo(() => {
    const m = new Map<string, PullNode[]>();
    for (const pr of filteredPulls ?? []) {
      const key = pr.headRefName || '(unknown branch)';
      m.set(key, [...(m.get(key) ?? []), pr]);
    }
    return [...m.entries()];
  }, [filteredPulls]);

  const renderPr = (pr: PullNode) => {
    const key = prKey(pr);
    const res = results[key];
    const repoBusy = merging?.repo === pr.repository.nameWithOwner;
    const ciState = checkStateOf(pr);
    const ciFailed = ciState === 'FAILURE' || ciState === 'ERROR';
    const canMerge = pr.mergeable === 'MERGEABLE' && !pr.isDraft && !ciFailed;
    return (
      <div
        key={key}
        className={`rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2 transition-all duration-300 ${
          leaving.has(key) ? 'pointer-events-none translate-x-8 opacity-0' : ''
        }`}>
        <CiBadge state={ciState} />
        <a
          href={pr.url}
          target="_blank"
          rel="noreferrer"
          className="link link-hover min-w-0 flex-1 truncate text-sm">
          <span className="text-base-content/50">
            {pr.repository.nameWithOwner}#{pr.number}
          </span>{' '}
          {pr.isDraft && (
            <span className="badge badge-ghost badge-xs mr-1">draft</span>
          )}
          {pr.title}
        </a>
        <span className="text-base-content/50 hidden text-xs sm:inline">
          {pr.author?.login} · {pr.headRefName} → {pr.baseRefName}
        </span>
        {res && (
          <span className={`text-xs ${res.ok ? 'text-success' : 'text-error'}`}>
            {res.msg}
          </span>
        )}
        <button
          className="btn btn-success btn-xs"
          disabled={!canMerge || repoBusy}
          title={
            pr.isDraft
              ? 'Draft PR'
              : ciFailed
                ? 'CI failed'
                : pr.mergeable !== 'MERGEABLE'
                  ? `Not mergeable (${pr.mergeable.toLowerCase()})`
                  : 'Squash and merge'
          }
          onClick={() => squashMerge(pr)}>
          {merging?.repo === pr.repository.nameWithOwner &&
          merging.num === pr.number
            ? '…'
            : 'Squash & merge'}
        </button>
      </div>
    );
  };

  return (
    <GitHubGate>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Pull requests</h1>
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
          Open PRs on repositories you own · squash &amp; merge via REST API
        </p>

        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search pull requests"
          placeholder="Search title, repository, branch, author…"
        />

        {error && <div className="alert alert-error alert-sm">{error}</div>}
        {!pulls && !error && <PullsSkeleton />}
        {pulls?.length === 0 && (
          <p className="text-base-content/60 text-sm">No open PRs.</p>
        )}
        {pulls && pulls.length > 0 && filteredPulls?.length === 0 && (
          <p className="text-base-content/60 text-sm">
            No pull requests match “{query}”.
          </p>
        )}

        {filteredPulls && filteredPulls.length > 0 && (
          <div className="space-y-1.5">
            {groups.map(([branch, prs]) => (
              <div key={branch} className="space-y-1.5">
                <div className="text-base-content/50 flex items-center gap-2 px-1 pt-2 text-xs font-medium">
                  <span className="truncate font-mono">{branch}</span>
                  <span className="badge badge-ghost badge-xs">
                    {prs.length} PR{prs.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="border-base-300 ml-3 space-y-1.5 border-l-2 pl-3">
                  {prs.map(renderPr)}
                </div>
              </div>
            ))}
          </div>
        )}

        {pulls && (pulls.length > 0 || page > 0) && (
          <div className="flex items-center justify-center gap-2">
            <button
              className="btn btn-ghost btn-xs"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}>
              ← Prev
            </button>
            <span className="text-base-content/50 text-xs">
              Page {page + 1}
              {totalCount > 0 && ` of ${Math.ceil(totalCount / 50)}`} ·{' '}
              {query.trim()
                ? `${filteredPulls?.length ?? 0} of ${pulls.length}`
                : pulls.length}{' '}
              PRs
            </span>
            <button
              className="btn btn-ghost btn-xs"
              disabled={!hasNext || !endCursor}
              onClick={() => {
                setCursors((c) => {
                  const next = c.slice(0, page + 1);
                  next[page + 1] = endCursor;
                  return next;
                });
                setPage((p) => p + 1);
              }}>
              Next →
            </button>
          </div>
        )}
      </div>
    </GitHubGate>
  );
};

export default PullsPage;
