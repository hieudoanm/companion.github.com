import type { FC, ReactNode } from 'react';
import { langColor } from '@/lib/wrapped';
import type { WrappedStats } from '@/lib/wrapped';
import {
  fmt,
  S,
  StoryBig,
  StoryFooter,
  StoryFrame,
  StoryKicker,
  StoryLabel,
  StoryStat,
} from './frame';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

const Bar: FC<{
  label: string;
  sub?: string;
  value: number;
  max: number;
  display: string;
  color?: string;
}> = ({ label, sub, value, max, display, color = S.green }) => (
  <div className="text-sm">
    <div className="flex items-baseline justify-between gap-2">
      <span className="min-w-0 truncate font-semibold">{label}</span>
      <span className="flex-none text-xs" style={{ color: S.dim }}>
        {display}
      </span>
    </div>
    {sub && (
      <div className="truncate text-[11px]" style={{ color: S.dim }}>
        {sub}
      </div>
    )}
    <div
      className="mt-1 h-2.5 overflow-hidden rounded-full"
      style={{ background: '#010409' }}>
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.min((value / max) * 100, 100)}%`,
          background: `linear-gradient(90deg, ${color}, ${S.greenDark})`,
        }}
      />
    </div>
  </div>
);

// GitHub-style contribution grid, fixed palette for PNG export.
const StoryHeatmap: FC<{ stats: WrappedStats }> = ({ stats }) => {
  const weeks = stats.weeks;
  const max = Math.max(...weeks.flat().map((d) => d.count), 1);
  const level = (count: number) => {
    if (count <= 0) return '#161b22';
    const r = count / max;
    return r > 0.75
      ? S.green
      : r > 0.5
        ? '#2ea043'
        : r > 0.25
          ? '#1f6f2e'
          : '#0e4429';
  };
  return (
    <div className="flex gap-[3px] overflow-hidden">
      {weeks.map((week, wi) => (
        <div key={wi} className="flex flex-1 flex-col gap-[3px]">
          {week.map((d) => (
            <div
              key={d.date}
              title={`${fmtDay(d.date)}: ${d.count}`}
              className="aspect-square w-full rounded-[2px]"
              style={{ background: level(d.count) }}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

export const buildSlides = (stats: WrappedStats): ReactNode[] => {
  const count = 7;
  const slides: ReactNode[] = [];
  const topRepo = stats.topRepos[0];
  const topLang = stats.languages[0];
  const repoMax = Math.max(...stats.topRepos.map((r) => r.total), 1);
  const langMax = Math.max(...stats.languages.map((l) => l.bytes), 1);
  const topWeekday =
    WEEKDAYS[stats.weekdayCounts.indexOf(Math.max(...stats.weekdayCounts))];

  // 1 — Intro
  slides.push(
    <StoryFrame key="intro">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <StoryKicker>GitHub Wrapped</StoryKicker>
        <div
          className="mt-8 flex h-24 w-24 items-center justify-center rounded-full text-4xl font-black"
          style={{
            background: `linear-gradient(135deg, ${S.blueDark}, ${S.purple})`,
            color: '#fff',
          }}>
          {(stats.name ?? stats.login).charAt(0).toUpperCase()}
        </div>
        <div className="mt-4 text-xl font-bold" style={{ color: S.dim }}>
          @{stats.login}
        </div>
        <StoryBig size={110}>{fmt(stats.totalContributions)}</StoryBig>
        <p className="mt-2 text-xl" style={{ color: S.dim }}>
          contributions in the last 12 months
        </p>
        <div
          className="mt-10 rounded-3xl px-10 py-6"
          style={{ background: S.panel }}>
          <StoryBig size={56}>{stats.repoCount.toLocaleString()}</StoryBig>
          <StoryLabel>repos owned</StoryLabel>
        </div>
        <p className="mt-8 text-sm" style={{ color: S.dim }}>
          {stats.yearsActive} yrs on GitHub · {fmt(stats.followers)} followers ·{' '}
          {fmt(stats.gists)} gists
        </p>
      </div>
      <StoryFooter index={0} count={count} />
    </StoryFrame>
  );

  // 2 — Activity & streaks
  slides.push(
    <StoryFrame key="activity">
      <StoryKicker>Your year in commits</StoryKicker>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <StoryStat label="Active days" value={fmt(stats.activeDays)} />
        <StoryStat
          label="Best day"
          value={stats.bestDay ? fmt(stats.bestDay.count) : '—'}
          accent={S.gold}
        />
        <StoryStat label="Longest streak" value={`${stats.longestStreak}d`} />
        <StoryStat
          label="Current streak"
          value={`${stats.currentStreak}d`}
          accent={S.green}
        />
      </div>
      {stats.bestDay && (
        <p className="mt-5 text-sm" style={{ color: S.dim }}>
          Peak day was{' '}
          <span className="font-bold" style={{ color: S.text }}>
            {fmtDay(stats.bestDay.date)}
          </span>{' '}
          with {fmt(stats.bestDay.count)} contributions.
        </p>
      )}
      <p className="mt-2 text-sm" style={{ color: S.dim }}>
        Averaging {stats.avgPerActiveDay.toFixed(1)} contributions per active
        day.
      </p>
      <StoryFooter index={1} count={count} />
    </StoryFrame>
  );

  // 3 — Contribution breakdown
  slides.push(
    <StoryFrame key="breakdown">
      <StoryKicker>What you shipped</StoryKicker>
      <div className="mt-5 grid grid-cols-3 gap-3">
        <StoryStat
          label="Commits"
          value={fmt(stats.commits)}
          accent={S.green}
        />
        <StoryStat
          label="Pull requests"
          value={fmt(stats.pullRequests)}
          accent={S.blue}
        />
        <StoryStat label="Issues" value={fmt(stats.issues)} accent={S.purple} />
        <StoryStat label="Reviews" value={fmt(stats.reviews)} accent={S.gold} />
        <StoryStat label="PRs merged" value={fmt(stats.mergedPrs)} />
        <StoryStat label="Issues closed" value={fmt(stats.closedIssues)} />
      </div>
      <div
        className="mt-5 rounded-2xl p-5 text-center"
        style={{ background: S.panel }}>
        <StoryBig size={64}>{stats.reposCreated}</StoryBig>
        <StoryLabel>repos created</StoryLabel>
      </div>
      <StoryFooter index={2} count={count} />
    </StoryFrame>
  );

  // 4 — Top repos
  slides.push(
    <StoryFrame key="repos">
      <StoryKicker>Your top repositories</StoryKicker>
      <div className="mt-4 flex flex-1 flex-col justify-center">
        <div className="space-y-3">
          {stats.topRepos.slice(0, 5).map((r, i) => (
            <Bar
              key={r.name}
              label={`${i + 1}. ${r.name}`}
              sub={`${fmt(r.commits)} commits · ${fmt(r.prs)} PRs · ${fmt(r.issues)} issues · ★${fmt(r.stars)}`}
              value={r.total}
              max={repoMax}
              display={fmt(r.total)}
              color={i === 0 ? S.blue : i === 1 ? S.purple : S.dim}
            />
          ))}
          {stats.topRepos.length === 0 && (
            <p style={{ color: S.dim }}>No repository data.</p>
          )}
        </div>
        <p className="mt-4 text-sm" style={{ color: S.dim }}>
          Contributions across {fmt(stats.contributedRepoCount)} repos you
          touched.
        </p>
      </div>
      <StoryFooter index={3} count={count} />
    </StoryFrame>
  );

  // 5 — Languages
  slides.push(
    <StoryFrame key="languages">
      <StoryKicker>Stack of the year</StoryKicker>
      <div className="mt-4 flex flex-1 flex-col justify-center">
        <div className="space-y-3">
          {stats.languages.slice(0, 5).map((l, i) => {
            const gb = (l.bytes / 1e9).toFixed(1);
            return (
              <Bar
                key={l.name}
                label={l.name}
                value={l.bytes}
                max={langMax}
                display={
                  l.bytes > 1e9 ? `${gb} GB` : `${Math.round(l.bytes / 1e6)} MB`
                }
                color={i === 0 && topLang ? langColor(l.name) : S.dim}
              />
            );
          })}
          {stats.languages.length === 0 && (
            <p style={{ color: S.dim }}>No language data.</p>
          )}
        </div>
        {topLang && (
          <p className="mt-4 text-sm" style={{ color: S.dim }}>
            Most-written language:{' '}
            <span className="font-bold" style={{ color: S.text }}>
              {topLang.name}
            </span>
          </p>
        )}
      </div>
      <StoryFooter index={4} count={count} />
    </StoryFrame>
  );

  // 6 — Contribution rhythm
  slides.push(
    <StoryFrame key="rhythm">
      <StoryKicker>Contribution rhythm</StoryKicker>
      <div className="mt-4 flex flex-1 flex-col justify-center">
        <StoryLabel>Your year, day by day</StoryLabel>
        <div className="mt-3">
          <StoryHeatmap stats={stats} />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <StoryStat
            label="Best month"
            value={stats.bestMonth?.label ?? '—'}
            accent={S.gold}
          />
          <StoryStat label="Top weekday" value={topWeekday} />
          <StoryStat
            label="Repos w/ commits"
            value={fmt(stats.reposWithCommits)}
          />
        </div>
      </div>
      <StoryFooter index={5} count={count} />
    </StoryFrame>
  );

  // 7 — Outro
  slides.push(
    <StoryFrame key="outro">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <StoryKicker>That&apos;s your Wrapped</StoryKicker>
        <StoryBig size={72}>@{stats.login}</StoryBig>
        {stats.badges.length > 0 && (
          <div className="mt-6 flex max-w-[380px] flex-wrap justify-center gap-2">
            {stats.badges.map((b) => (
              <span
                key={b}
                className="rounded-full px-4 py-1.5 text-sm font-bold"
                style={{
                  background: S.panel,
                  border: `1px solid ${S.blueDark}`,
                  color: S.blue,
                }}>
                {b}
              </span>
            ))}
          </div>
        )}
        <p className="mt-10 text-sm" style={{ color: S.dim }}>
          Share your year — tap download on any slide.
        </p>
      </div>
      <StoryFooter index={6} count={count} />
    </StoryFrame>
  );

  return slides;
};
