import Link from 'next/link';
import type { FC } from 'react';
import type { IconType } from 'react-icons';
import {
  PiArrowUpRight,
  PiGitPullRequest,
  PiLockKey,
  PiSparkle,
  PiUsersThree,
} from 'react-icons/pi';

interface AppCard {
  href: string;
  title: string;
  description: string;
  icon: IconType;
}

const APPS: AppCard[] = [
  {
    href: '/apps/dashboard/',
    title: 'Dashboard',
    description:
      'Repositories, open pull requests, issue triage, Actions runs, artifact retention, releases, CI state, and close/merge/delete controls.',
    icon: PiGitPullRequest,
  },
  {
    href: '/apps/wrapped/',
    title: 'GitHub Wrapped',
    description:
      'A year-in-review of contributions, streaks, repositories, languages, and shareable stories.',
    icon: PiSparkle,
  },
  {
    href: '/apps/following/',
    title: 'My Following',
    description:
      'A searchable, categorized directory of followed GitHub users and organizations.',
    icon: PiUsersThree,
  },
];

const HomePage: FC = () => (
  <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
    <section className="mx-auto max-w-2xl text-center">
      <p className="text-primary text-sm font-semibold tracking-wide uppercase">
        GitHub Companion desktop
      </p>
      <h1 className="text-base-content mt-3 text-4xl font-bold tracking-tight text-balance sm:text-5xl">
        Your GitHub workspace, local-first
      </h1>
      <p className="text-base-content/60 mt-4 text-lg">
        Dashboards and yearly insights powered directly by the GitHub API — no
        backend, analytics, or telemetry.
      </p>
    </section>

    <section className="mt-10 grid gap-4 md:grid-cols-3">
      {APPS.map((app) => {
        const Icon = app.icon;
        return (
          <Link
            key={app.href}
            href={app.href}
            className="card border-base-300 bg-base-100 hover:border-primary/40 group border transition-colors">
            <div className="card-body">
              <div className="flex items-center justify-between">
                <span className="btn btn-primary btn-sm btn-square pointer-events-none">
                  <Icon className="h-4 w-4" />
                </span>
                <PiArrowUpRight className="text-base-content/30 group-hover:text-primary h-4 w-4 transition-colors" />
              </div>
              <h2 className="card-title mt-4 text-xl">{app.title}</h2>
              <p className="text-base-content/60 text-sm">{app.description}</p>
            </div>
          </Link>
        );
      })}
    </section>

    <section className="alert border-base-300 bg-base-200/50 mt-8 border">
      <PiLockKey className="h-5 w-5 shrink-0" />
      <div>
        <h3 className="font-semibold">Token stays on this device</h3>
        <p className="text-base-content/60 text-sm">
          Dashboard and Wrapped ask for a GitHub personal access token once,
          validate it against <code>api.github.com</code>, and store it only in
          this app&apos;s local storage.
        </p>
      </div>
    </section>
  </main>
);

export default HomePage;
