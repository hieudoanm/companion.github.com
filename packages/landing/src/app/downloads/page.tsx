import type { Metadata } from 'next';
import type { FC } from 'react';
import {
  PiAppleLogo,
  PiBrowser,
  PiGoogleChromeLogo,
  PiLinuxLogo,
  PiTerminal,
  PiWindowsLogo,
} from 'react-icons/pi';
import { FaFirefox, FaSafari } from 'react-icons/fa';

import DownloadsTemplate from '@/components/templates/DownloadsTemplate';
import type { DownloadCell } from '@/components/templates/DownloadsTemplate';

export const metadata: Metadata = {
  title: 'Downloads',
  description:
    'Download GitHub Companion — the free, open-source browser extension that opens github.com links in a new tab — and the github CLI for macOS, Windows, and Linux.',
  alternates: { canonical: '/downloads/' },
};

const REPO = 'https://github.com/hieudoanm/companion.github.com';
const RELEASES = `${REPO}/releases/latest/download`;
const RELEASE_PAGE = `${REPO}/releases/latest`;
const INSTALL_SH = `curl -fsSL ${REPO}/raw/master/scripts/install.sh | sh`;

const CLI: DownloadCell[] = [
  {
    name: 'macOS (Silicon)',
    icon: PiAppleLogo,
    desc: 'Apple Silicon Macs — M1 and later.',
    assets: [
      {
        label: 'Apple Silicon',
        href: `${RELEASES}/cli-github-aarch64-apple-darwin`,
      },
    ],
  },
  {
    name: 'macOS (Intel)',
    icon: PiAppleLogo,
    desc: 'Intel-based Macs.',
    assets: [
      { label: 'Intel', href: `${RELEASES}/cli-github-x86_64-apple-darwin` },
    ],
  },
  {
    name: 'Linux',
    icon: PiLinuxLogo,
    desc: 'x86_64 GNU/Linux distributions.',
    assets: [
      {
        label: 'x86_64',
        href: `${RELEASES}/cli-github-x86_64-unknown-linux-gnu`,
      },
      {
        label: 'ARM64',
        href: `${RELEASES}/cli-github-aarch64-unknown-linux-gnu`,
      },
    ],
  },
  {
    name: 'Windows',
    icon: PiWindowsLogo,
    desc: 'Windows 10/11, x86_64.',
    assets: [
      {
        label: '.exe',
        href: `${RELEASES}/cli-github-x86_64-pc-windows-msvc.exe`,
      },
      {
        label: 'ARM64 (.exe)',
        href: `${RELEASES}/cli-github-aarch64-pc-windows-msvc.exe`,
      },
    ],
  },
];

const EXTENSIONS: DownloadCell[] = [
  {
    name: 'Chromium',
    icon: PiGoogleChromeLogo,
    desc: 'Chrome, Edge, Brave, Arc — Manifest V3 build.',
    assets: [
      { label: '.crx', href: `${RELEASES}/github-companion-v3.crx` },
      { label: '.zip', href: `${RELEASES}/github-companion-v3.zip` },
    ],
  },
  {
    name: 'Firefox',
    icon: FaFirefox,
    desc: 'Firefox and other WebExtensions-compatible browsers — Manifest V2 build.',
    assets: [
      { label: '.xpi', href: `${RELEASES}/github-companion-v2.xpi` },
      { label: '.zip', href: `${RELEASES}/github-companion-v2.zip` },
    ],
  },
  {
    name: 'Safari',
    icon: FaSafari,
    desc: 'Safari — WebExtension build for macOS.',
    assets: [
      {
        label: '.zip',
        href: `${RELEASES}/github-companion-safari.zip`,
      },
    ],
  },
];

const Downloads: FC = () => (
  <DownloadsTemplate
    title="Download GitHub Companion"
    tagline="A free, open-source browser extension that opens github.com links in a new tab on any site — plus a terminal dashboard for your repos and PRs."
    releaseUrl={RELEASE_PAGE}
    sections={[
      { icon: PiTerminal, title: 'CLI', cells: CLI, dropdown: true },
      {
        icon: PiBrowser,
        title: 'Browsers Extensions',
        cells: EXTENSIONS,
        dropdown: true,
      },
    ]}
    panels={[
      {
        icon: PiTerminal,
        title: 'Install from source',
        content: (
          <>
            <p className="text-base-content/60 mb-4 text-sm">
              The extension installs straight from a release asset — no build
              step:
            </p>
            <pre className="bg-base-300 mb-4 overflow-x-auto rounded-lg p-4 font-mono text-sm">
              <code>{INSTALL_SH}</code>
            </pre>
            <p className="text-base-content/60 text-sm">
              The <code>github</code> CLI builds locally with{' '}
              <a href="https://rustup.rs" className="text-primary">
                rustup
              </a>{' '}
              — <code>cargo install --path crates/github-cli</code> from a clone
              of the repository.
            </p>
          </>
        ),
      },
    ]}
  />
);

export default Downloads;
