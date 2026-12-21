'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { FC } from 'react';
import { PiGithubLogo } from 'react-icons/pi';
import ThemeToggle from '@/components/ThemeToggle';

const LINKS = [
  { href: '/apps/dashboard', label: 'Dashboard' },
  { href: '/apps/wrapped', label: 'Wrapped' },
  { href: '/apps/following', label: 'Following' },
];

const AppNav: FC = () => {
  const pathname = usePathname();

  return (
    <header className="border-base-content/10 bg-base-100/90 sticky top-0 z-50 border-b backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-5">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <Image
            src="/logo.svg"
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 shrink-0"
          />
          <span className="hidden font-serif text-lg font-bold tracking-tight sm:inline">
            GitHub Companion
          </span>
        </Link>
        <nav className="ml-auto flex items-center gap-1">
          {LINKS.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`btn btn-ghost btn-sm ${active ? 'btn-active' : ''}`}>
                {link.label}
              </Link>
            );
          })}
          <ThemeToggle className="btn btn-ghost btn-sm btn-square ml-1" />
          <a
            href="https://github.com/hieudoanm/companion.github.com"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open source repository"
            className="btn btn-ghost btn-sm btn-square">
            <PiGithubLogo className="h-4 w-4" />
          </a>
        </nav>
      </div>
    </header>
  );
};

export default AppNav;
