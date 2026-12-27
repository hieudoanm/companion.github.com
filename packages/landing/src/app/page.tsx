import type { Metadata, NextPage } from 'next';
import type { FC } from 'react';
import CTA from '@/components/molecules/CTA';
import Features from '@/components/molecules/Features';
import Hero from '@/components/molecules/Hero';
import SectionHead from '@/components/molecules/SectionHead';
import {
  PiArrowSquareOut,
  PiBrowser,
  PiCursorClick,
  PiGithubLogo,
  PiShieldCheck,
  PiTabs,
} from 'react-icons/pi';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

const GITHUB = 'https://github.com/hieudoanm/companion.github.com';
const EXTENSION = `${GITHUB}/tree/master/packages/extensions/browsers`;

const FEATURES = [
  {
    icon: PiArrowSquareOut,
    title: 'GitHub links open in a new tab',
    body: 'Click any github.com link on any site — articles, READMEs, docs, social posts — and it opens in a new tab instead of navigating away from what you were reading.',
  },
  {
    icon: PiCursorClick,
    title: 'Plain clicks only',
    body: 'Ctrl, Cmd, Shift, and Alt-click keep your browser’s native behaviour. Links that already target a new tab are left completely alone.',
  },
  {
    icon: PiGithubLogo,
    title: 'Every GitHub host',
    body: 'Covers github.com, gist.github.com, raw.githubusercontent.com and the other GitHub-owned domains — not just the main site.',
  },
  {
    icon: PiShieldCheck,
    title: 'Minimal permissions, local-only',
    body: 'The extension asks only for storage and runs a tiny content script. No analytics, no remote code, no accounts — open source, audit it yourself.',
  },
];

const STEPS = [
  {
    title: 'Install the extension',
    body: 'Grab the Chromium or Firefox build from the downloads page — or load the source build unpacked in developer mode.',
    snippet: 'github-companion → chrome://extensions → Load unpacked',
  },
  {
    title: 'Browse normally',
    body: 'The content script watches for clicks on GitHub links across every page you visit. Nothing changes until you click one.',
    snippet: 'click handler → github.com URL? → new tab',
  },
  {
    title: 'Keep your place',
    body: 'The original tab stays exactly where it was — scroll position, form state, and reading context are all preserved.',
    snippet: 'preventDefault → window.open(_blank, noopener)',
  },
];

const StepCard: FC<{ step: (typeof STEPS)[number]; index: number }> = ({
  step,
  index,
}) => (
  <article className="card border-base-300 bg-base-100 rounded-2xl border p-6">
    <span className="text-accent mb-2 block font-mono text-sm font-semibold">
      {String(index + 1).padStart(2, '0')}
    </span>
    <h3 className="text-base-content m-0 mb-2 text-lg font-bold">
      {step.title}
    </h3>
    <p className="text-base-content/60 text-sm">{step.body}</p>
    <code className="border-base-300 bg-base-200 text-base-content/60 mt-4 block overflow-x-auto rounded-lg border px-3 py-2 font-mono text-xs">
      {step.snippet}
    </code>
  </article>
);

const NewTabCard: FC = () => (
  <div className="border-base-300 bg-base-100 mx-auto w-full max-w-sm rounded-2xl border shadow-xl">
    <div className="border-base-300 flex items-center gap-4 border-b px-5 py-4">
      <div className="bg-primary/10 text-primary flex h-12 w-12 items-center justify-center rounded-lg">
        <PiTabs className="h-6 w-6" />
      </div>
      <div className="min-w-0">
        <p className="text-base-content m-0 truncate text-base font-bold">
          GitHub Companion
        </p>
        <p className="text-base-content/50 m-0 truncate font-mono text-xs">
          new tab links · enabled
        </p>
      </div>
      <a
        href="/downloads/"
        className="text-primary ml-auto shrink-0 text-xs font-semibold">
        downloads ↗
      </a>
    </div>
    <div className="divide-base-300 divide-y">
      <div className="px-5 py-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-base-content/70 text-sm">
            github.com/hieudoanm
          </span>
          <span className="text-success text-sm font-semibold">→ new tab</span>
        </div>
        <div className="bg-base-200 h-2 overflow-hidden rounded-full">
          <div className="bg-primary h-full w-full rounded-full" />
        </div>
        <p className="text-base-content/50 mt-1.5 mb-0 text-xs">
          plain click intercepted
        </p>
      </div>
      <div className="px-5 py-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-base-content/70 text-sm">
            ⌘-click github.com link
          </span>
          <span className="text-base-content/50 text-sm font-semibold">
            native
          </span>
        </div>
        <div className="bg-base-200 h-2 overflow-hidden rounded-full">
          <div className="bg-base-300 h-full w-1/3 rounded-full" />
        </div>
        <p className="text-base-content/50 mt-1.5 mb-0 text-xs">
          modifiers untouched
        </p>
      </div>
      <div className="flex items-center gap-3 px-5 py-3">
        <PiBrowser className="text-base-content/40 h-4 w-4" />
        <span className="text-base-content/70 text-sm">Runs on every site</span>
        <span className="text-success ml-auto text-xs font-semibold">
          &lt;all_urls&gt;
        </span>
      </div>
    </div>
  </div>
);

const HomePage: NextPage = () => (
  <main>
    <Hero
      title="GitHub links, always in a new tab."
      description="GitHub Companion is a free, open-source browser extension that intercepts clicks on github.com links — on any site — and opens them in a new tab, so you never lose your place."
      primary={{ label: 'Download the extension', href: '/downloads/' }}
      secondary={{ label: 'View source', href: GITHUB, external: true }}
      stats={[
        { value: 'MV2 + MV3', label: 'manifest builds' },
        { value: '2', label: 'browser families' },
        { value: 'MIT', label: 'open source' },
      ]}>
      <NewTabCard />
    </Hero>

    <section id="features" className="bg-base-200 py-20">
      <div className="mx-auto w-full max-w-6xl px-5">
        <Features
          title="What it does"
          description="One content script, one rule: GitHub links open in a new tab — everything else behaves exactly as before."
          features={FEATURES}
        />
      </div>
    </section>

    <section id="how-it-works" className="py-20">
      <div className="mx-auto w-full max-w-6xl px-5">
        <SectionHead
          title="How it works"
          description="The extension watches clicks in the capture phase and rewrites only the GitHub ones. No page is modified, no data leaves your browser."
        />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((step, i) => (
            <StepCard key={step.title} step={step} index={i} />
          ))}
        </div>
      </div>
    </section>

    <section className="py-20">
      <div className="mx-auto w-full max-w-3xl px-5">
        <div className="card border-base-300 bg-base-100 rounded-2xl border p-6 text-center">
          <div className="bg-accent/10 text-accent mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg">
            <PiGithubLogo className="h-6 w-6" />
          </div>
          <h3 className="text-base-content m-0 mb-2 text-lg font-bold">
            Open source, hackable
          </h3>
          <p className="text-base-content/60 mx-auto mb-4 max-w-md text-sm">
            TypeScript end to end — content script, floating widget, and a pure
            URL classifier with unit tests. Issues and pull requests welcome.
          </p>
          <a
            href={EXTENSION}
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline btn-sm">
            Browse the source
          </a>
        </div>
      </div>
    </section>

    <CTA
      title="Never lose your place on a GitHub link again."
      description="Install GitHub Companion and the next github.com link you click opens in a new tab — automatically."
      primary={{ label: 'Get the extension', href: '/downloads/' }}
      secondary={{ label: 'View source', href: GITHUB, external: true }}
    />
  </main>
);

export default HomePage;
