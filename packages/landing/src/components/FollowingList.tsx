'use client';

import { useMemo, useState } from 'react';
import type { FC } from 'react';
import { PiMagnifyingGlass } from 'react-icons/pi';

export interface FollowingEntry {
  username: string;
  id: number;
  name?: string;
  description?: string;
  link: string;
  type: 'User' | 'Organization';
  category?: string;
  subcategory?: string;
}

const EntryLink: FC<{ entry: FollowingEntry }> = ({ entry }) => (
  <a
    href={entry.link}
    target="_blank"
    rel="noopener noreferrer"
    className="group bg-base-100 hover:bg-base-200 flex items-center gap-2.5 px-2.5 py-2">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={`https://avatars.githubusercontent.com/u/${entry.id}?v=4`}
      alt={entry.username}
      loading="lazy"
      className="h-14 w-14 shrink-0 rounded-full"
    />
    <span className="min-w-0">
      <span className="block truncate text-sm font-medium group-hover:underline">
        {entry.name || `@${entry.username}`}
      </span>
      <span className="text-base-content/50 block truncate text-xs">
        @{entry.username}
      </span>
      <span className="text-base-content/40 mt-0.5 block truncate text-xs">
        {entry.description || '-'}
      </span>
    </span>
  </a>
);

const Subsection: FC<{ title: string; items: FollowingEntry[] }> = ({
  title,
  items,
}) => (
  <div>
    <h3 className="text-base-content/60 mb-1 text-xs font-medium tracking-wide uppercase">
      {title} <span className="font-normal">({items.length})</span>
    </h3>
    <div className="border-base-300 bg-base-300 grid grid-cols-1 gap-px overflow-hidden rounded-lg border sm:grid-cols-2 lg:grid-cols-3">
      {items.map((entry) => (
        <EntryLink key={entry.username} entry={entry} />
      ))}
    </div>
  </div>
);

const Section: FC<{ title: string; items: FollowingEntry[] }> = ({
  title,
  items,
}) => {
  const bySubcategory = new Map<string, FollowingEntry[]>();
  for (const entry of items) {
    const key = entry.subcategory || 'Other';
    const list = bySubcategory.get(key) ?? [];
    list.push(entry);
    bySubcategory.set(key, list);
  }
  const subcategories = [...bySubcategory.keys()].sort((a, b) =>
    a.localeCompare(b)
  );

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold tracking-wide uppercase">
        {title}{' '}
        <span className="text-base-content/50 font-normal">
          ({items.length})
        </span>
      </h2>
      {subcategories.length === 1 ? (
        <Subsection
          title={subcategories[0]}
          items={bySubcategory.get(subcategories[0])!}
        />
      ) : (
        <div className="space-y-4">
          {subcategories.map((sub) => (
            <Subsection key={sub} title={sub} items={bySubcategory.get(sub)!} />
          ))}
        </div>
      )}
    </section>
  );
};

const FollowingList: FC<{ entries: FollowingEntry[] }> = ({ entries }) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) =>
      [e.name, e.username, e.category, e.subcategory, e.description]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q))
    );
  }, [entries, query]);

  const orgs = filtered.filter((e) => e.type === 'Organization');
  const users = filtered.filter((e) => e.type === 'User');

  const byCategory = new Map<string, FollowingEntry[]>();
  for (const entry of orgs) {
    const key = entry.category || 'Other';
    const list = byCategory.get(key) ?? [];
    list.push(entry);
    byCategory.set(key, list);
  }
  const categories = [...byCategory.keys()].sort((a, b) => a.localeCompare(b));

  return (
    <>
      <div className="relative mb-6">
        <PiMagnifyingGlass className="text-base-content/40 pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, username, category, subcategory, description…"
          aria-label="Search followed accounts"
          className="border-base-content/10 bg-base-200/50 focus:border-primary/50 w-full rounded-xl border py-2.5 pr-4 pl-10 text-sm transition-colors outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-base-content/50 py-8 text-center text-sm">
          No accounts match “{query}”.
        </p>
      ) : (
        <div className="space-y-6">
          {categories.map((category) => (
            <Section
              key={category}
              title={category}
              items={byCategory.get(category)!}
            />
          ))}
          {users.length > 0 && <Section title="Personal" items={users} />}
        </div>
      )}
    </>
  );
};

export default FollowingList;
