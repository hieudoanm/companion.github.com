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

interface ArtifactWorkflowRun {
  id?: number;
  head_branch?: string | null;
  head_sha?: string | null;
}

interface Artifact {
  id: number;
  name: string;
  size_in_bytes: number;
  url: string;
  archive_download_url: string;
  expired: boolean;
  created_at: string | null;
  expires_at: string | null;
  updated_at: string | null;
  digest?: string | null;
  workflow_run?: ArtifactWorkflowRun | null;
}

interface ArtifactEntry extends Artifact {
  repo: string;
}

interface ArtifactListResponse {
  total_count?: number;
  artifacts?: Artifact[];
}

interface DeleteResult {
  ok: boolean;
  msg: string;
}

const PAGE_SIZE = 100;

const ArtifactsSkeleton: FC = () => (
  <div className="space-y-1.5">
    {Array.from({ length: 6 }, (_, i) => (
      <div
        key={i}
        className="rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2">
        <div className="skeleton h-5 w-16 rounded" />
        <div className="skeleton h-3 flex-1 rounded" />
        <div className="skeleton hidden h-3 w-44 rounded sm:block" />
        <div className="skeleton h-6 w-16 rounded" />
      </div>
    ))}
  </div>
);

const chunk = <T,>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 'B';
  for (const next of units) {
    if (value < 1024) break;
    value /= 1024;
    unit = next;
  }
  const formatted = value >= 10 ? value.toFixed(0) : value.toFixed(1);
  return `${formatted.replace(/\.0$/, '')} ${unit}`;
};

const timeAgo = (iso: string | null): string => {
  if (!iso) return 'unknown date';
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return 'unknown date';
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86_400)}d ago`;
};

const timeUntil = (iso: string | null): string => {
  if (!iso) return 'no expiry';
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return 'unknown expiry';
  const seconds = Math.floor((then - Date.now()) / 1000);
  if (seconds <= 0) return 'expired';
  if (seconds < 3600)
    return `expires in ${Math.max(1, Math.floor(seconds / 60))}m`;
  if (seconds < 86_400) return `expires in ${Math.floor(seconds / 3600)}h`;
  return `expires in ${Math.floor(seconds / 86_400)}d`;
};

const artifactKey = (artifact: ArtifactEntry) =>
  `${artifact.repo}#${artifact.id}`;

const fetchRepoArtifacts = async (repo: string): Promise<ArtifactEntry[]> => {
  const first = await ghRest<ArtifactListResponse>(
    `/repos/${repo}/actions/artifacts?per_page=${PAGE_SIZE}&page=1`
  );
  const artifacts = [...(first.artifacts ?? [])];
  const total = first.total_count ?? artifacts.length;
  const pages = Math.ceil(total / PAGE_SIZE);
  for (let page = 2; page <= pages; page += 1) {
    const res = await ghRest<ArtifactListResponse>(
      `/repos/${repo}/actions/artifacts?per_page=${PAGE_SIZE}&page=${page}`
    );
    const pageArtifacts = res.artifacts ?? [];
    artifacts.push(...pageArtifacts);
    if (pageArtifacts.length < PAGE_SIZE) break;
  }
  return artifacts.map((artifact) => ({ ...artifact, repo }));
};

const ArtifactsPage: FC = () => {
  const [artifacts, setArtifacts] = useState<ArtifactEntry[] | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, DeleteResult>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const repos = await ghRest<UserRepo[]>(
          '/user/repos?per_page=100&sort=pushed&direction=desc&affiliation=owner'
        );
        const entries: ArtifactEntry[] = [];
        // ~8 repositories in parallel keeps us well under secondary rate limits.
        for (const batch of chunk(repos, 8)) {
          const lists = await Promise.all(
            batch.map((repo) =>
              fetchRepoArtifacts(repo.full_name).catch(
                () => [] as ArtifactEntry[]
              )
            )
          );
          for (const list of lists) entries.push(...list);
          if (cancelled) return;
        }
        entries.sort((a, b) =>
          (b.created_at ?? '').localeCompare(a.created_at ?? '')
        );
        if (!cancelled) {
          setArtifacts(entries);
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
    setArtifacts(null);
    setResults({});
    setConfirming(null);
    setRefreshing(true);
    setRefreshKey((key) => key + 1);
  };

  const filteredArtifacts = useMemo(() => {
    if (!artifacts) return null;
    const q = query.trim().toLowerCase();
    if (!q) return artifacts;
    return artifacts.filter((artifact) =>
      [
        artifact.repo,
        artifact.name,
        String(artifact.id),
        `#${artifact.id}`,
        String(artifact.workflow_run?.id ?? ''),
        artifact.workflow_run?.head_branch ?? '',
        artifact.expired ? 'expired' : 'active',
        artifact.digest ?? '',
        formatBytes(artifact.size_in_bytes),
      ].some((value) => value.toLowerCase().includes(q))
    );
  }, [artifacts, query]);

  const artifactGroups = useMemo(() => {
    const groups = new Map<string, ArtifactEntry[]>();
    for (const artifact of filteredArtifacts ?? []) {
      const repo = artifact.repo || '(unknown repository)';
      groups.set(repo, [...(groups.get(repo) ?? []), artifact]);
    }
    return [...groups.entries()].sort(([left], [right]) =>
      left.localeCompare(right)
    );
  }, [filteredArtifacts]);

  const active =
    filteredArtifacts?.filter((artifact) => !artifact.expired).length ?? 0;
  const expired = (filteredArtifacts?.length ?? 0) - active;
  const storageBytes =
    filteredArtifacts?.reduce(
      (sum, artifact) => sum + (artifact.expired ? 0 : artifact.size_in_bytes),
      0
    ) ?? 0;

  const deleteArtifact = async (artifact: ArtifactEntry) => {
    const key = artifactKey(artifact);
    setConfirming(null);
    setDeleting(key);
    setResults((current) => ({
      ...current,
      [key]: { ok: false, msg: 'deleting…' },
    }));
    try {
      await ghRest<null>(
        `/repos/${artifact.repo}/actions/artifacts/${artifact.id}`,
        { method: 'DELETE' }
      );
      setArtifacts(
        (current) =>
          current?.filter((item) => artifactKey(item) !== key) ?? null
      );
      setResults((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    } catch (e) {
      setResults((current) => ({
        ...current,
        [key]: {
          ok: false,
          msg: String(e instanceof Error ? e.message : e),
        },
      }));
    } finally {
      setDeleting(null);
    }
  };

  const renderArtifact = (artifact: ArtifactEntry) => {
    const key = artifactKey(artifact);
    const result = results[key];
    const busy = deleting === key;
    const runId = artifact.workflow_run?.id;
    const runUrl = runId
      ? `https://github.com/${artifact.repo}/actions/runs/${runId}`
      : `https://github.com/${artifact.repo}/actions`;
    const branch = artifact.workflow_run?.head_branch || '(unknown branch)';
    return (
      <div
        key={key}
        className="rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2">
        <span
          className={`badge badge-sm shrink-0 ${
            artifact.expired ? 'badge-ghost' : 'badge-success'
          }`}>
          {artifact.expired ? 'expired' : 'active'}
        </span>
        <a
          href={runUrl}
          target="_blank"
          rel="noreferrer"
          className="link link-hover min-w-0 flex-1 truncate text-sm">
          {artifact.name}
        </a>
        <span className="text-base-content/50 hidden text-xs lg:inline">
          {branch} · {timeAgo(artifact.created_at)} ·{' '}
          {artifact.expired ? 'expired' : timeUntil(artifact.expires_at)}
        </span>
        <span className="badge badge-ghost badge-xs shrink-0">
          {formatBytes(artifact.size_in_bytes)}
        </span>
        {result && (
          <span
            className={`text-xs ${result.ok ? 'text-success' : 'text-error'}`}>
            {result.msg}
          </span>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {confirming === key ? (
            <>
              <button
                className="btn btn-error btn-xs"
                disabled={deleting !== null}
                title="Permanently delete this artifact"
                onClick={() => void deleteArtifact(artifact)}>
                {busy ? 'Deleting…' : 'Confirm'}
              </button>
              <button
                className="btn btn-ghost btn-xs"
                disabled={busy}
                onClick={() => setConfirming(null)}>
                Cancel
              </button>
            </>
          ) : (
            <button
              className="btn btn-error btn-outline btn-xs"
              disabled={deleting !== null}
              title="Delete this artifact"
              onClick={() => setConfirming(key)}>
              Delete
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <GitHubGate>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Artifacts</h1>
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
          Workflow artifacts across repositories you own · deletion is permanent
        </p>

        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search artifacts"
          placeholder="Search artifact, repository, branch, status…"
        />

        {error && <div className="alert alert-error alert-sm">{error}</div>}
        {!artifacts && !error && <ArtifactsSkeleton />}
        {artifacts?.length === 0 && (
          <p className="text-base-content/60 text-sm">
            No workflow artifacts found.
          </p>
        )}
        {artifacts &&
          artifacts.length > 0 &&
          filteredArtifacts?.length === 0 && (
            <p className="text-base-content/60 text-sm">
              No artifacts match “{query}”.
            </p>
          )}

        {filteredArtifacts && filteredArtifacts.length > 0 && (
          <>
            <p className="text-base-content/50 text-xs">
              {active} active · {expired} expired · {formatBytes(storageBytes)}{' '}
              active storage
              {query.trim() &&
                ` · ${filteredArtifacts.length} of ${artifacts?.length ?? 0} shown`}
            </p>
            <div className="space-y-4">
              {artifactGroups.map(([repo, repoArtifacts]) => (
                <div key={repo} className="space-y-1.5">
                  <div className="text-base-content/50 flex items-center gap-2 px-1 pt-2 text-xs font-medium">
                    <span className="truncate font-mono">{repo}</span>
                    <span className="badge badge-ghost badge-xs">
                      {repoArtifacts.length} artifact
                      {repoArtifacts.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="border-base-300 ml-3 space-y-1.5 border-l-2 pl-3">
                    {repoArtifacts.map(renderArtifact)}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="rounded-box border-base-300 border p-4">
          <h2 className="text-sm font-semibold">Artifact retention</h2>
          <p className="text-base-content/60 mt-1 text-xs">
            Artifact deletion cannot be undone. Expired artifacts are already
            unavailable for download and may disappear from GitHub
            automatically.
          </p>
          <p className="text-base-content/40 mt-2 text-xs">
            Source:{' '}
            <a
              className="link"
              href="https://docs.github.com/en/actions/how-tos/manage-workflow-runs/remove-workflow-artifacts"
              target="_blank"
              rel="noreferrer">
              GitHub Docs — removing workflow artifacts
            </a>
          </p>
        </div>
      </div>
    </GitHubGate>
  );
};

export default ArtifactsPage;
