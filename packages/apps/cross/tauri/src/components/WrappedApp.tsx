'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { type FC, useEffect, useState } from 'react';
import { LuPlay, LuRefreshCw } from 'react-icons/lu';
import Activity from '@/components/wrapped/Activity';
import Heatmap from '@/components/wrapped/Heatmap';
import RepoLists from '@/components/wrapped/RepoLists';
import StatCard from '@/components/wrapped/StatCard';
import { clearGithubCache } from '@/lib/github';
import { fetchWrappedStats, type WrappedStats } from '@/lib/wrapped';

const StoryView = dynamic(
  () => import('@/components/wrapped/story/StoryView'),
  { ssr: false }
);

const fmt = (n: number) => n.toLocaleString('en-US');

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

const Skeleton: FC = () => (
  <div className="space-y-4">
    <div className="card border-base-300 bg-base-100 rounded-2xl border p-6">
      <div className="skeleton h-8 w-64 rounded" />
      <div className="skeleton mt-3 h-4 w-40 rounded" />
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className="card border-base-300 bg-base-100 rounded-2xl border p-4">
          <div className="skeleton h-3 w-20 rounded" />
          <div className="skeleton mt-2 h-7 w-14 rounded" />
        </div>
      ))}
    </div>
    <div className="card border-base-300 bg-base-100 rounded-2xl border p-5">
      <div className="skeleton h-40 w-full rounded" />
    </div>
  </div>
);

const WrappedView: FC<{ stats: WrappedStats }> = ({ stats }) => {
  const [showStories, setShowStories] = useState(false);
  const displayName = stats.name ?? stats.login;
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          className="btn btn-primary btn-sm"
          onClick={() => setShowStories(true)}>
          <LuPlay className="h-4 w-4" /> View stories
        </button>
      </div>
      <header className="card border-base-300 bg-base-100 rounded-2xl border p-6 text-center">
        <Image
          src={stats.avatarUrl}
          alt={displayName}
          width={72}
          height={72}
          unoptimized
          className="mx-auto h-[72px] w-[72px] rounded-full"
        />
        <h1 className="text-base-content m-0 mt-3 text-3xl font-bold">
          {displayName}
        </h1>
        <p className="text-base-content/60 m-0 mt-1 text-sm">
          @{stats.login} · GitHub Wrapped · last 12 months · {stats.yearsActive}{' '}
          yrs of contributions
        </p>
        {stats.restrictedContributions > 0 && (
          <p className="text-base-content/50 m-0 mt-1 text-xs">
            +{stats.restrictedContributions.toLocaleString('en-US')} private
            contributions (hidden details)
          </p>
        )}
        {stats.badges.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {stats.badges.map((b) => (
              <span
                key={b}
                className="badge badge-primary badge-outline font-semibold">
                {b}
              </span>
            ))}
          </div>
        )}
      </header>

      <section className="card border-primary/40 bg-primary/5 rounded-2xl border p-6 text-center">
        <p className="text-base-content/60 m-0 text-sm font-semibold tracking-wide uppercase">
          Total contributions
        </p>
        <p className="text-primary m-0 mt-1 text-6xl font-bold tabular-nums">
          {fmt(stats.totalContributions)}
        </p>
        <p className="text-base-content/60 m-0 mt-1 text-sm">
          across {stats.contributedRepoCount} repos · {fmt(stats.repoCount)}{' '}
          repos owned · {fmt(stats.followers)} followers · {fmt(stats.gists)}{' '}
          gists
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Active days"
          value={fmt(stats.activeDays)}
          sub="days with ≥1 contribution"
        />
        <StatCard
          label="Best day"
          value={stats.bestDay ? fmt(stats.bestDay.count) : '—'}
          sub={stats.bestDay ? fmtDay(stats.bestDay.date) : 'no activity'}
        />
        <StatCard
          label="Longest streak"
          value={`${stats.longestStreak}d`}
          sub="consecutive active days"
        />
        <StatCard
          label="Current streak"
          value={`${stats.currentStreak}d`}
          sub="still going"
        />
        <StatCard label="Commits" value={fmt(stats.commits)} />
        <StatCard label="Pull requests" value={fmt(stats.pullRequests)} />
        <StatCard label="Issues" value={fmt(stats.issues)} />
        <StatCard label="Reviews" value={fmt(stats.reviews)} />
        <StatCard
          label="PRs merged"
          value={fmt(stats.mergedPrs)}
          sub="all time"
        />
        <StatCard
          label="Issues closed"
          value={fmt(stats.closedIssues)}
          sub="all time"
        />
        <StatCard
          label="Repos created"
          value={fmt(stats.reposCreated)}
          sub="last 12 months"
        />
        <StatCard
          label="Repos committed to"
          value={fmt(stats.reposWithCommits)}
        />
        <StatCard label="Repos with PRs" value={fmt(stats.reposWithPrs)} />
        <StatCard
          label="Repos with issues"
          value={fmt(stats.reposWithIssues)}
        />
        <StatCard label="Repos reviewed" value={fmt(stats.reposWithReviews)} />
        <StatCard label="Following" value={fmt(stats.following)} />
      </section>

      <Activity stats={stats} />

      <section className="card border-base-300 bg-base-100 rounded-2xl border p-5">
        <h2 className="text-base-content m-0 mb-3 text-lg font-bold">
          Contribution graph
        </h2>
        <Heatmap weeks={stats.weeks} />
      </section>

      <RepoLists stats={stats} />

      {showStories && (
        <StoryView stats={stats} onClose={() => setShowStories(false)} />
      )}
    </div>
  );
};

const WrappedApp: FC = () => {
  const [stats, setStats] = useState<WrappedStats | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchWrappedStats()
      .then((s) => {
        if (!cancelled) setStats(s);
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : 'Failed to load stats');
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  if (error)
    return (
      <div className="alert alert-error">
        <span>{error}</span>
        <button
          className="btn btn-ghost btn-xs"
          onClick={() => {
            clearGithubCache();
            setError('');
            setRefreshKey((k) => k + 1);
          }}>
          <LuRefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    );
  if (!stats) return <Skeleton />;
  return (
    <>
      <div className="mb-4 flex justify-end">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => {
            clearGithubCache();
            setRefreshKey((k) => k + 1);
          }}>
          <LuRefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>
      <WrappedView stats={stats} />
    </>
  );
};

export default WrappedApp;
