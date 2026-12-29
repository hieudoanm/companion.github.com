import type { FC } from 'react';
import type { WrappedStats } from '@/lib/wrapped';

const MIX = [
  {
    label: 'Commits',
    color: 'bg-primary',
    value: (s: WrappedStats) => s.commits,
  },
  {
    label: 'Pull requests',
    color: 'bg-accent',
    value: (s: WrappedStats) => s.pullRequests,
  },
  {
    label: 'Issues',
    color: 'bg-warning',
    value: (s: WrappedStats) => s.issues,
  },
  { label: 'Reviews', color: 'bg-info', value: (s: WrappedStats) => s.reviews },
];

const ContributionMix: FC<{ stats: WrappedStats }> = ({ stats }) => {
  const parts = MIX.map((m) => ({
    label: m.label,
    color: m.color,
    value: m.value(stats),
  }));
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (total === 0) return null;
  return (
    <section className="card border-base-300 bg-base-100 rounded-2xl border p-5">
      <h2 className="text-base-content m-0 mb-3 text-lg font-bold">
        What you contributed
      </h2>
      <div className="flex h-3 w-full overflow-hidden rounded-full">
        {parts.map((p) =>
          p.value > 0 ? (
            <div
              key={p.label}
              className={p.color}
              style={{ width: `${(p.value / total) * 100}%` }}
            />
          ) : null
        )}
      </div>
      <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-x-4 gap-y-1.5 p-0 sm:grid-cols-4">
        {parts.map((p) => (
          <li
            key={p.label}
            className="text-base-content/70 flex items-center gap-2 text-xs">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${p.color}`} />
            <span>{p.label}</span>
            <span className="text-base-content/40 ml-auto tabular-nums">
              {p.value.toLocaleString('en-US')} ·{' '}
              {Math.round((p.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const WeekdayChart: FC<{ stats: WrappedStats }> = ({ stats }) => {
  const max = Math.max(...stats.weekdayCounts, 1);
  return (
    <div>
      <div className="flex h-20 items-end gap-1.5">
        {stats.weekdayCounts.map((c, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <div
              className="bg-primary/70 w-full rounded-t"
              style={{ height: `${Math.max((c / max) * 100, c > 0 ? 4 : 2)}%` }}
              title={`${DAYS[i]} — ${c.toLocaleString('en-US')} contributions`}
            />
          </div>
        ))}
      </div>
      <div className="text-base-content/40 mt-1 flex gap-1.5 text-[10px]">
        {DAYS.map((d, i) => (
          <span key={i} className="flex-1 text-center">
            {d}
          </span>
        ))}
      </div>
    </div>
  );
};

const RhythmCard: FC<{ stats: WrappedStats }> = ({ stats }) => (
  <section className="card border-base-300 bg-base-100 rounded-2xl border p-5">
    <h2 className="text-base-content m-0 mb-3 text-lg font-bold">
      Your rhythm
    </h2>
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="text-base-content/50 m-0 text-xs font-semibold tracking-wide uppercase">
          Best month
        </p>
        <p className="text-base-content m-0 mt-1 text-xl font-bold">
          {stats.bestMonth?.label ?? '—'}
        </p>
        <p className="text-base-content/50 m-0 text-xs">
          {stats.bestMonth
            ? `${stats.bestMonth.count.toLocaleString('en-US')} contributions`
            : 'no activity'}
        </p>
      </div>
      <div>
        <p className="text-base-content/50 m-0 mb-1 text-xs font-semibold tracking-wide uppercase">
          By weekday
        </p>
        <WeekdayChart stats={stats} />
      </div>
    </div>
    <p className="text-base-content/50 m-0 mt-3 text-xs">
      Averaged {stats.avgPerActiveDay.toLocaleString('en-US')} contributions per
      active day across {stats.activeDays.toLocaleString('en-US')} active days.
    </p>
  </section>
);

const Activity: FC<{ stats: WrappedStats }> = ({ stats }) => (
  <div className="space-y-4">
    <ContributionMix stats={stats} />
    <RhythmCard stats={stats} />
  </div>
);

export default Activity;
