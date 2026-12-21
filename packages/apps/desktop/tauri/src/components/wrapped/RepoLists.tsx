import type { FC } from 'react';
import { langColor, type WrappedRepo, type WrappedStats } from '@/lib/wrapped';

const fmt = (n: number) => n.toLocaleString('en-US');

const TopRepos: FC<{ repos: WrappedRepo[] }> = ({ repos }) => (
  <ol className="divide-base-300 m-0 list-none divide-y p-0">
    {repos.map((r, i) => (
      <li key={r.name} className="flex items-center gap-3 py-2.5">
        <span className="text-base-content/30 w-6 shrink-0 text-sm font-bold tabular-nums">
          {i + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base-content m-0 truncate text-sm font-semibold">
            {r.name}
          </p>
          <p className="text-base-content/50 m-0 text-xs">
            {[
              r.commits && `${r.commits} commits`,
              r.prs && `${r.prs} PRs`,
              r.issues && `${r.issues} issues`,
              r.reviews && `${r.reviews} reviews`,
            ]
              .filter(Boolean)
              .join(' · ') || 'contributions'}
          </p>
        </div>
        <span className="text-base-content/60 shrink-0 text-xs tabular-nums">
          ★ {fmt(r.stars)}
        </span>
      </li>
    ))}
  </ol>
);

const Languages: FC<{ languages: WrappedStats['languages'] }> = ({
  languages,
}) => {
  const total = languages.reduce((s, l) => s + l.bytes, 0);
  if (total === 0) return null;
  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full">
        {languages.map((l) => (
          <div
            key={l.name}
            style={{
              width: `${(l.bytes / total) * 100}%`,
              backgroundColor: langColor(l.name),
            }}
          />
        ))}
      </div>
      <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-x-4 gap-y-1.5 p-0">
        {languages.slice(0, 6).map((l) => (
          <li
            key={l.name}
            className="text-base-content/70 flex items-center gap-2 text-xs">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: langColor(l.name) }}
            />
            <span className="truncate">{l.name}</span>
            <span className="text-base-content/40 ml-auto tabular-nums">
              {Math.round((l.bytes / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const CreatedRepos: FC<{ repos: WrappedStats['createdRepos'] }> = ({
  repos,
}) => (
  <ol className="divide-base-300 m-0 list-none divide-y p-0">
    {repos.slice(0, 6).map((r) => (
      <li key={r.name} className="flex items-center gap-3 py-2">
        <span className="text-base-content/70 min-w-0 flex-1 truncate text-sm font-medium">
          {r.name}
        </span>
        <span className="text-base-content/40 shrink-0 text-xs">
          {new Date(r.date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'UTC',
          })}
        </span>
      </li>
    ))}
  </ol>
);

const RepoLists: FC<{ stats: WrappedStats }> = ({ stats }) => (
  <div className="grid gap-4 lg:grid-cols-2">
    <section className="card border-base-300 bg-base-100 rounded-2xl border p-5">
      <h2 className="text-base-content m-0 mb-2 text-lg font-bold">
        Top repos you contributed to
      </h2>
      {stats.topRepos.length > 0 ? (
        <TopRepos repos={stats.topRepos} />
      ) : (
        <p className="text-base-content/50 m-0 text-sm">
          No repo contributions.
        </p>
      )}
    </section>
    <section className="card border-base-300 bg-base-100 rounded-2xl border p-5">
      <h2 className="text-base-content m-0 mb-3 text-lg font-bold">
        Languages across your repos
      </h2>
      <Languages languages={stats.languages} />
    </section>
    <section className="card border-base-300 bg-base-100 rounded-2xl border p-5 lg:col-span-2">
      <h2 className="text-base-content m-0 mb-1 text-lg font-bold">
        Repositories you created
        <span className="text-base-content/40 ml-2 text-sm font-normal">
          {stats.reposCreated} in the last 12 months
        </span>
      </h2>
      {stats.createdRepos.length > 0 ? (
        <CreatedRepos repos={stats.createdRepos} />
      ) : (
        <p className="text-base-content/50 m-0 text-sm">
          No repositories created in this period.
        </p>
      )}
    </section>
  </div>
);

export default RepoLists;
