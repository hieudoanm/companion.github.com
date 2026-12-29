'use client';

import { type FC, useEffect, useMemo, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import DashboardTabs from '@/components/DashboardTabs';
import GitHubGate from '@/components/GitHubGate';
import SearchInput from '@/components/SearchInput';
import {
  clearGithubCache,
  clearToken,
  ghGraphqlCached,
  ghRest,
  type IssueNode,
  type IssueSearchResponse,
} from '@/lib/github';

const ISSUES_QUERY = `query($q: String!, $after: String) {
  viewer { login }
  search(query: $q, type: ISSUE, first: 50, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on Issue {
        number
        title
        url
        state
        updatedAt
        author { login }
        repository { nameWithOwner }
        comments { totalCount }
        labels(first: 6) { nodes { name color } }
      }
    }
  }
}`;

type CloseReason = 'completed' | 'not_planned';

interface CloseResult {
  ok: boolean;
  msg: string;
}

const timeAgo = (iso: string) => {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return iso;
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3_600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3_600)}h ago`;
  return `${Math.floor(seconds / 86_400)}d ago`;
};

const IssuesSkeleton: FC = () => (
  <div className="space-y-1.5">
    {Array.from({ length: 6 }, (_, i) => (
      <div
        key={i}
        className="rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2">
        <div className="skeleton h-5 w-12 rounded" />
        <div className="skeleton h-3 flex-1 rounded" />
        <div className="skeleton hidden h-3 w-32 rounded sm:block" />
        <div className="skeleton h-6 w-24 rounded" />
      </div>
    ))}
  </div>
);

const issueKey = (issue: IssueNode) =>
  `${issue.repository.nameWithOwner}#${issue.number}`;

const IssuesPage: FC = () => {
  const [issues, setIssues] = useState<IssueNode[] | null>(null);
  const [error, setError] = useState('');
  const [closing, setClosing] = useState<{
    repo: string;
    num: number;
  } | null>(null);
  const [results, setResults] = useState<Record<string, CloseResult>>({});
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
    ghGraphqlCached<IssueSearchResponse>(
      `issues:${cursor ?? 'first'}`,
      ISSUES_QUERY,
      {
        q: 'is:issue is:open user:@me',
        after: cursor,
      }
    )
      .then((res) => {
        if (res.errors?.length) throw new Error(res.errors[0].message);
        if (!cancelled) {
          setIssues(
            (res.data?.search.nodes ?? []).filter(Boolean) as IssueNode[]
          );
          setHasNext(res.data?.search.pageInfo.hasNextPage ?? false);
          setEndCursor(res.data?.search.pageInfo.endCursor ?? null);
          setRefreshing(false);
          const login = res.data?.viewer.login;
          if (login) {
            ghRest<{ total_count: number }>(
              `/search/issues?q=${encodeURIComponent(`is:issue is:open user:${login}`)}&per_page=1`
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

  const closeIssue = async (issue: IssueNode, reason: CloseReason) => {
    const key = issueKey(issue);
    setClosing({ repo: issue.repository.nameWithOwner, num: issue.number });
    setResults((r) => ({ ...r, [key]: { ok: false, msg: 'closing…' } }));
    const [owner, repo] = issue.repository.nameWithOwner.split('/');
    try {
      const res = await ghRest<{ state: string; state_reason?: string | null }>(
        `/repos/${owner}/${repo}/issues/${issue.number}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ state: 'closed', state_reason: reason }),
        }
      );
      const closed = res.state === 'CLOSED' || res.state === 'closed';
      setResults((r) => ({
        ...r,
        [key]: {
          ok: closed,
          msg: closed
            ? reason === 'not_planned'
              ? 'closed as not planned'
              : 'closed as completed'
            : 'not closed',
        },
      }));
      if (closed) {
        clearGithubCache();
        setTotalCount((count) => Math.max(0, count - 1));
        setLeaving((s) => new Set(s).add(key));
        setTimeout(() => {
          setIssues(
            (items) => items?.filter((i) => issueKey(i) !== key) ?? null
          );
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
      setClosing(null);
    }
  };

  const filteredIssues = useMemo(() => {
    if (!issues) return null;
    const q = query.trim().toLowerCase();
    if (!q) return issues;
    return issues.filter((issue) =>
      [
        issue.title,
        issue.repository.nameWithOwner,
        String(issue.number),
        `#${issue.number}`,
        issue.author?.login ?? '',
        ...issue.labels.nodes.map((label) => label?.name ?? ''),
      ].some((value) => value.toLowerCase().includes(q))
    );
  }, [issues, query]);

  const groups = useMemo(() => {
    const m = new Map<string, IssueNode[]>();
    for (const issue of filteredIssues ?? []) {
      const key = issue.repository.nameWithOwner || '(unknown repository)';
      m.set(key, [...(m.get(key) ?? []), issue]);
    }
    return [...m.entries()];
  }, [filteredIssues]);

  const renderIssue = (issue: IssueNode) => {
    const key = issueKey(issue);
    const res = results[key];
    const busy = closing?.repo === issue.repository.nameWithOwner;
    const labels = issue.labels.nodes.filter(
      (label): label is { name: string; color: string } => label !== null
    );
    return (
      <div
        key={key}
        className={`rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2 transition-all duration-300 ${
          leaving.has(key) ? 'pointer-events-none translate-x-8 opacity-0' : ''
        }`}>
        <span className="badge badge-info badge-sm shrink-0">issue</span>
        <a
          href={issue.url}
          target="_blank"
          rel="noreferrer"
          className="link link-hover min-w-0 flex-1 truncate text-sm">
          <span className="text-base-content/50">#{issue.number}</span>{' '}
          {issue.title}
        </a>
        {labels.length > 0 && (
          <span className="hidden max-w-44 gap-1 overflow-hidden lg:flex">
            {labels.map((label) => (
              <span key={label.name} className="badge badge-ghost badge-xs">
                {label.name}
              </span>
            ))}
          </span>
        )}
        <span className="text-base-content/50 hidden text-xs sm:inline">
          {issue.author?.login ?? 'unknown'} · {issue.comments.totalCount}{' '}
          comment{issue.comments.totalCount === 1 ? '' : 's'} ·{' '}
          {timeAgo(issue.updatedAt)}
        </span>
        {res && (
          <span className={`text-xs ${res.ok ? 'text-success' : 'text-error'}`}>
            {res.msg}
          </span>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <button
            className="btn btn-success btn-xs"
            disabled={closing !== null}
            title="Close as completed"
            onClick={() => closeIssue(issue, 'completed')}>
            {busy && closing.num === issue.number ? '…' : 'Complete'}
          </button>
          <button
            className="btn btn-warning btn-xs"
            disabled={closing !== null}
            title="Close as not planned"
            onClick={() => closeIssue(issue, 'not_planned')}>
            {busy && closing.num === issue.number ? '…' : 'Not planned'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <GitHubGate>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Issues</h1>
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
          Open issues on repositories you own · close as completed or not
          planned via the REST API
        </p>

        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search issues"
          placeholder="Search title, repository, author, label…"
        />

        {error && <div className="alert alert-error alert-sm">{error}</div>}
        {!issues && !error && <IssuesSkeleton />}
        {issues?.length === 0 && (
          <p className="text-base-content/60 text-sm">No open issues.</p>
        )}
        {issues && issues.length > 0 && filteredIssues?.length === 0 && (
          <p className="text-base-content/60 text-sm">
            No issues match “{query}”.
          </p>
        )}

        {filteredIssues && filteredIssues.length > 0 && (
          <div className="space-y-1.5">
            {groups.map(([repo, repoIssues]) => (
              <div key={repo} className="space-y-1.5">
                <div className="text-base-content/50 flex items-center gap-2 px-1 pt-2 text-xs font-medium">
                  <span className="truncate font-mono">{repo}</span>
                  <span className="badge badge-ghost badge-xs">
                    {repoIssues.length} issue
                    {repoIssues.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="border-base-300 ml-3 space-y-1.5 border-l-2 pl-3">
                  {repoIssues.map(renderIssue)}
                </div>
              </div>
            ))}
          </div>
        )}

        {issues && (issues.length > 0 || page > 0) && (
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
                ? `${filteredIssues?.length ?? 0} of ${issues.length}`
                : issues.length}{' '}
              issues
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

export default IssuesPage;
