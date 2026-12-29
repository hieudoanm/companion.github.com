'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { FC } from 'react';

const TABS = [
  { href: '/apps/dashboard', label: 'Repositories' },
  { href: '/apps/dashboard/pulls', label: 'Pull requests' },
  { href: '/apps/dashboard/issues', label: 'Issues' },
  { href: '/apps/dashboard/actions', label: 'Actions' },
  { href: '/apps/dashboard/artifacts', label: 'Artifacts' },
  { href: '/apps/dashboard/releases', label: 'Releases' },
];

const DashboardTabs: FC = () => {
  const pathname = usePathname();
  return (
    <div className="join">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`btn btn-sm join-item ${pathname === t.href ? 'btn-active' : ''}`}>
          {t.label}
        </Link>
      ))}
    </div>
  );
};

export default DashboardTabs;
