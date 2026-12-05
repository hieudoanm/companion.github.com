import type { Metadata } from 'next';
import type { FC } from 'react';
import GitHubGate from '@/components/GitHubGate';
import WrappedApp from '@/components/WrappedApp';

export const metadata: Metadata = {
  title: 'GitHub Wrapped',
  description:
    'Your year on GitHub — contributions, streaks, top repos and languages, computed in your browser from the GitHub API.',
  alternates: { canonical: '/apps/wrapped/' },
};

const WrappedPage: FC = () => (
  <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
    <GitHubGate>
      <WrappedApp />
    </GitHubGate>
  </main>
);

export default WrappedPage;
