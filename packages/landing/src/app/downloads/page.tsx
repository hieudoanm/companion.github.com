import type { Metadata } from 'next';
import type { FC } from 'react';
import type { IconType } from 'react-icons';
import {
  PiBrowser,
  PiDownloadSimple,
  PiGithubLogo,
  PiTerminal,
} from 'react-icons/pi';

export const metadata: Metadata = {
  title: 'Downloads',
  description:
    'Download GitHub Companion — the free, open-source browser extension that opens github.com links in a new tab — for Chromium and Firefox.',
  alternates: { canonical: '/downloads/' },
};

const REPO = 'https://github.com/hieudoanm/github.com';
const RELEASES = `${REPO}/releases/latest/download`;
const EXTENSION = `${REPO}/tree/master/packages/extensions/browsers`;

interface Asset {
  label: string;
  href: string;
}

interface Cell {
  name: string;
  icon: IconType;
  desc: string;
  assets: Asset[];
}

const CELLS: Cell[] = [
  {
    name: 'CLI',
    icon: PiTerminal,
    desc: 'github — a terminal dashboard for your repos and PRs, plus repo generators (LICENSE, .gitignore, CODE_OF_CONDUCT, languages SVG).',
    assets: [
      { label: 'macOS (Apple Silicon)', href: `${RELEASES}/cli-github-aarch64-apple-darwin` },
      { label: 'macOS (Intel)', href: `${RELEASES}/cli-github-x86_64-apple-darwin` },
      { label: 'Linux', href: `${RELEASES}/cli-github-x86_64-unknown-linux-gnu` },
      { label: 'Windows', href: `${RELEASES}/cli-github-x86_64-pc-windows-msvc.exe` },
    ],
  },
  {
    name: 'Chromium',
    icon: PiBrowser,
    desc: 'Chrome, Edge, Brave, Arc — Manifest V3 build.',
    assets: [
      { label: '.crx', href: `${RELEASES}/github-companion-v3.crx` },
      { label: '.zip', href: `${RELEASES}/github-companion-v3.zip` },
    ],
  },
  {
    name: 'Firefox',
    icon: PiBrowser,
    desc: 'Firefox and other WebExtensions-compatible browsers — Manifest V2 build.',
    assets: [
      { label: '.xpi', href: `${RELEASES}/github-companion-v2.xpi` },
      { label: '.zip', href: `${RELEASES}/github-companion-v2.zip` },
    ],
  },
  {
    name: 'Source',
    icon: PiGithubLogo,
    desc: 'Build it yourself — the extension is plain TypeScript + webpack.',
    assets: [
      { label: 'Repository', href: EXTENSION },
      { label: 'Latest release', href: `${REPO}/releases/latest` },
    ],
  },
];

const Downloads: FC = () => (
  <main>
    <section className="py-20">
      <div className="mx-auto w-full max-w-6xl px-5">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h1 className="m-0 text-4xl leading-tight tracking-normal text-balance">
            Download GitHub Companion
          </h1>
          <p className="mt-3 text-lg text-base-content/60">
            A free, open-source browser extension that opens github.com links in
            a new tab on any site — so you never lose your place.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {CELLS.map((c) => (
            <div
              key={c.name}
              className="card border-base-300 bg-base-100 border p-6">
              <div className="bg-primary/10 text-primary mb-3.5 flex h-11 w-11 items-center justify-center rounded-lg">
                <c.icon className="h-6 w-6" />
              </div>
              <h3 className="text-base-content m-0 text-lg leading-tight">
                {c.name}
              </h3>
              <p className="text-base-content/60 mt-1 text-sm">{c.desc}</p>
              <div className="mt-4 flex flex-col gap-2">
                {c.assets.map((a) => (
                  <a
                    key={a.href}
                    href={a.href}
                    className="btn btn-primary btn-sm gap-2">
                    <PiDownloadSimple className="h-3.5 w-3.5" />
                    {a.label}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  </main>
);

export default Downloads;
