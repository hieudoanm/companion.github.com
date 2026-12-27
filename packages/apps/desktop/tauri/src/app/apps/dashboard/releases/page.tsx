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

interface ReleaseAsset {
  size?: number;
  download_count?: number;
  browser_download_url?: string;
}

interface Release {
  id: number;
  tag_name: string;
  name?: string | null;
  draft: boolean;
  prerelease: boolean;
  html_url: string;
  target_commitish?: string | null;
  created_at: string | null;
  published_at: string | null;
  author?: { login?: string | null } | null;
  assets?: ReleaseAsset[];
}

interface ReleaseEntry extends Release {
  repo: string;
}

interface DeleteResult {
  ok: boolean;
  msg: string;
}

const PAGE_SIZE = 100;
const MAX_RELEASE_PAGES_PER_REPO = 10;

const ReleasesSkeleton: FC = () => (
  <div className="space-y-1.5">
    {Array.from({ length: 6 }, (_, i) => (
      <div
        key={i}
        className="rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2">
        <div className="skeleton h-5 w-16 rounded" />
        <div className="skeleton h-3 flex-1 rounded" />
        <div className="skeleton hidden h-3 w-52 rounded sm:block" />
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

const formatCount = (count: number): string => count.toLocaleString('en-US');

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

const releaseKey = (release: ReleaseEntry) => `${release.repo}#${release.id}`;

const releaseTitle = (release: Release) =>
  release.name?.trim() || release.tag_name;

const releaseStatus = (release: Release) => {
  if (release.draft) return 'draft';
  if (release.prerelease) return 'prerelease';
  return 'stable';
};

const releaseAssets = (release: Release) => {
  const assets = release.assets ?? [];
  return {
    count: assets.length,
    bytes: assets.reduce((sum, asset) => sum + (asset.size ?? 0), 0),
    downloads: assets.reduce(
      (sum, asset) => sum + (asset.download_count ?? 0),
      0
    ),
  };
};

const releaseTime = (release: Release) =>
  release.published_at ?? release.created_at;

const fetchRepoReleases = async (repo: string): Promise<ReleaseEntry[]> => {
  const releases: Release[] = [];
  for (let page = 1; page <= MAX_RELEASE_PAGES_PER_REPO; page += 1) {
    const pageReleases = await ghRest<Release[]>(
      `/repos/${repo}/releases?per_page=${PAGE_SIZE}&page=${page}`
    );
    releases.push(...pageReleases);
    if (pageReleases.length < PAGE_SIZE) break;
  }
  return releases.map((release) => ({ ...release, repo }));
};

const ReleasesPage: FC = () => {
  const [releases, setReleases] = useState<ReleaseEntry[] | null>(null);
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
        const entries: ReleaseEntry[] = [];
        for (const batch of chunk(repos, 8)) {
          const lists = await Promise.all(
            batch.map((repo) =>
              fetchRepoReleases(repo.full_name).catch(
                () => [] as ReleaseEntry[]
              )
            )
          );
          for (const list of lists) entries.push(...list);
          if (cancelled) return;
        }
        entries.sort((a, b) =>
          (releaseTime(b) ?? '').localeCompare(releaseTime(a) ?? '')
        );
        if (!cancelled) {
          setReleases(entries);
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
    setReleases(null);
    setResults({});
    setConfirming(null);
    setRefreshing(true);
    setRefreshKey((key) => key + 1);
  };

  const filteredReleases = useMemo(() => {
    if (!releases) return null;
    const q = query.trim().toLowerCase();
    if (!q) return releases;
    return releases.filter((release) => {
      const assets = releaseAssets(release);
      const status = releaseStatus(release);
      return [
        release.repo,
        releaseTitle(release),
        release.tag_name,
        String(release.id),
        `#${release.id}`,
        release.target_commitish ?? '',
        release.author?.login ?? '',
        status,
        status === 'stable' ? 'release' : '',
        String(assets.count),
        formatBytes(assets.bytes),
        formatCount(assets.downloads),
      ].some((value) => value.toLowerCase().includes(q));
    });
  }, [releases, query]);

  const totals = useMemo(() => {
    const rows = filteredReleases ?? [];
    return {
      releases: rows.length,
      drafts: rows.filter((release) => release.draft).length,
      prereleases: rows.filter((release) => release.prerelease).length,
      assets: rows.reduce(
        (sum, release) => sum + releaseAssets(release).count,
        0
      ),
      assetBytes: rows.reduce(
        (sum, release) => sum + releaseAssets(release).bytes,
        0
      ),
    };
  }, [filteredReleases]);

  const deleteRelease = async (release: ReleaseEntry) => {
    const key = releaseKey(release);
    setConfirming(null);
    setDeleting(key);
    setResults((current) => ({
      ...current,
      [key]: { ok: false, msg: 'deleting…' },
    }));
    try {
      await ghRest<null>(`/repos/${release.repo}/releases/${release.id}`, {
        method: 'DELETE',
      });
      setReleases(
        (current) => current?.filter((item) => releaseKey(item) !== key) ?? null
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

  const renderRelease = (release: ReleaseEntry) => {
    const key = releaseKey(release);
    const result = results[key];
    const busy = deleting === key;
    const assets = releaseAssets(release);
    const status = releaseStatus(release);
    const target = release.target_commitish || '(unknown target)';
    return (
      <div
        key={key}
        className="rounded-box border-base-300 bg-base-100 flex items-center gap-3 border px-3 py-2">
        <span
          className={`badge badge-sm shrink-0 ${
            release.draft
              ? 'badge-ghost'
              : release.prerelease
                ? 'badge-warning'
                : 'badge-success'
          }`}>
          {status}
        </span>
        <a
          href={release.html_url}
          target="_blank"
          rel="noreferrer"
          className="link link-hover min-w-0 flex-1 truncate text-sm">
          <span className="text-base-content/50">{release.repo}</span>{' '}
          {releaseTitle(release)}
        </a>
        <span className="text-base-content/50 hidden text-xs lg:inline">
          {target} · {timeAgo(releaseTime(release))} · {assets.count} assets ·{' '}
          {formatBytes(assets.bytes)} · {formatCount(assets.downloads)}{' '}
          downloads
        </span>
        <span className="badge badge-ghost badge-xs shrink-0">
          {release.tag_name}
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
                title="Permanently delete this release"
                onClick={() => void deleteRelease(release)}>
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
              title="Delete this release"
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
          <h1 className="text-xl font-semibold">Releases</h1>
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
          Releases across repositories you own · deletion is permanent
        </p>

        <SearchInput
          value={query}
          onChange={setQuery}
          label="Search releases"
          placeholder="Search release, repository, tag, status…"
        />

        {error && <div className="alert alert-error alert-sm">{error}</div>}
        {!releases && !error && <ReleasesSkeleton />}
        {releases?.length === 0 && (
          <p className="text-base-content/60 text-sm">No releases found.</p>
        )}
        {releases && releases.length > 0 && filteredReleases?.length === 0 && (
          <p className="text-base-content/60 text-sm">
            No releases match “{query}”.
          </p>
        )}

        {filteredReleases && filteredReleases.length > 0 && (
          <>
            <p className="text-base-content/50 text-xs">
              {totals.releases} releases · {totals.drafts} drafts ·{' '}
              {totals.prereleases} prereleases · {totals.assets} assets ·{' '}
              {formatBytes(totals.assetBytes)} in assets
              {query.trim() &&
                ` · ${filteredReleases.length} of ${releases?.length ?? 0} shown`}
            </p>
            <div className="space-y-1.5">
              {filteredReleases.map(renderRelease)}
            </div>
          </>
        )}

        <div className="rounded-box border-base-300 border p-4">
          <h2 className="text-sm font-semibold">Release deletion</h2>
          <p className="text-base-content/60 mt-1 text-xs">
            Deleting a release removes the release and its downloadable assets.
            The Git tag remains in the repository and can be used to create a
            new release later.
          </p>
          <p className="text-base-content/40 mt-2 text-xs">
            Source:{' '}
            <a
              className="link"
              href="https://docs.github.com/en/rest/releases/releases#delete-a-release"
              target="_blank"
              rel="noreferrer">
              GitHub Docs — deleting releases
            </a>
          </p>
        </div>
      </div>
    </GitHubGate>
  );
};

export default ReleasesPage;
