import type { Metadata } from 'next';
import type { FC } from 'react';
import { PiGithubLogo } from 'react-icons/pi';

import SectionHead from '@/components/molecules/SectionHead';
import FollowingList from '@/components/FollowingList';
import following from '../../../data/following.json';

export const metadata: Metadata = {
  title: 'My Following',
  description:
    'GitHub accounts and organizations followed by @hieudoanm on GitHub.',
  alternates: { canonical: '/apps/following/' },
};

const entries = following as Parameters<typeof FollowingList>[0]['entries'];
const orgCount = entries.filter((e) => e.type === 'Organization').length;
const userCount = entries.length - orgCount;
const categoryCount = new Set(entries.map((e) => e.category).filter(Boolean))
  .size;
const subcategoryCount = new Set(
  entries
    .filter((e) => e.category && e.subcategory)
    .map((e) => `${e.category}/${e.subcategory}`)
).size;

const FollowingPage: FC = () => (
  <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
    <SectionHead
      title="My Following"
      description={`${entries.length} accounts — ${orgCount} organizations in ${categoryCount} categories and ${subcategoryCount} subcategories, ${userCount} users.`}
    />

    <div className="-mt-8 mb-8 flex flex-wrap items-center justify-center gap-2">
      <a
        href="https://github.com/hieudoanm?tab=following"
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-primary btn-xs gap-1.5">
        <PiGithubLogo className="h-3.5 w-3.5" />
        GitHub
      </a>
    </div>

    <FollowingList entries={entries} />
  </main>
);

export default FollowingPage;
