import { fireEvent, render, screen } from '@testing-library/react';
import type { AnchorHTMLAttributes, ImgHTMLAttributes, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AppNav from '@/components/AppNav';
import CiBadge from '@/components/CiBadge';
import DashboardTabs from '@/components/DashboardTabs';
import SectionHead from '@/components/molecules/SectionHead';
import ThemeToggle, {
  DARK_THEME,
  LIGHT_THEME,
  THEME_STORAGE_KEY,
} from '@/components/ThemeToggle';
import StatCard from '@/components/wrapped/StatCard';
import { usePathname } from 'next/navigation';

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }));
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock('next/image', () => ({
  default: ({ alt, ...props }: ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt ?? ''} {...props} />
  ),
}));

const pathname = vi.mocked(usePathname);

describe('CiBadge', () => {
  it.each([
    [null, '—'],
    ['SUCCESS', 'CI ✓'],
    ['FAILURE', 'CI ✗'],
    ['ERROR', 'CI ✗'],
    ['ACTION_REQUIRED', 'CI !'],
    ['PENDING', 'CI …'],
    ['EXPECTED', 'CI …'],
    ['CUSTOM_STATE', 'CI CUSTOM_STATE'],
  ])('renders state %s as %s', (state, label) => {
    render(<CiBadge state={state} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe('DashboardTabs', () => {
  beforeEach(() => pathname.mockReturnValue('/apps/dashboard/pulls'));

  it('renders every tab and marks the active route', () => {
    render(<DashboardTabs />);
    expect(screen.getByRole('link', { name: 'Repositories' })).not.toHaveClass(
      'btn-active'
    );
    expect(screen.getByRole('link', { name: 'Pull requests' })).toHaveClass(
      'btn-active'
    );
    expect(screen.getByRole('link', { name: 'Issues' })).toHaveAttribute(
      'href',
      '/apps/dashboard/issues'
    );
    expect(screen.getByRole('link', { name: 'Actions' })).toHaveAttribute(
      'href',
      '/apps/dashboard/actions'
    );
    expect(screen.getByRole('link', { name: 'Artifacts' })).toHaveAttribute(
      'href',
      '/apps/dashboard/artifacts'
    );
    expect(screen.getByRole('link', { name: 'Releases' })).toHaveAttribute(
      'href',
      '/apps/dashboard/releases'
    );
  });
});

describe('AppNav', () => {
  it('renders branding, navigation, theme toggle, and active nested links', () => {
    pathname.mockReturnValue('/apps/wrapped/story');
    render(<AppNav />);
    expect(screen.getByText('GitHub Companion')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Wrapped' })).toHaveClass(
      'btn-active'
    );
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveClass(
      'btn-active'
    );
    expect(
      screen.getByRole('button', { name: 'Toggle dark mode' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Open source repository' })
    ).toHaveAttribute(
      'href',
      'https://github.com/hieudoanm/companion.github.com'
    );
  });
});

describe('ThemeToggle', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
  });

  it('toggles light/dark themes and persists the selection', () => {
    render(<ThemeToggle />);
    const button = screen.getByRole('button', { name: 'Toggle dark mode' });
    fireEvent.click(button);
    expect(document.documentElement).toHaveAttribute('data-theme', DARK_THEME);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(DARK_THEME);
    fireEvent.click(button);
    expect(document.documentElement).toHaveAttribute('data-theme', LIGHT_THEME);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(LIGHT_THEME);
  });

  it('still changes the session theme when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('private mode');
    });
    render(<ThemeToggle className="custom-class" />);
    fireEvent.click(screen.getByRole('button', { name: 'Toggle dark mode' }));
    expect(document.documentElement).toHaveAttribute('data-theme', DARK_THEME);
    expect(
      screen.getByRole('button', { name: 'Toggle dark mode' })
    ).toHaveClass('custom-class');
  });
});

describe('small presentational components', () => {
  it('renders SectionHead copy', () => {
    render(<SectionHead title="Heading" description="Description copy" />);
    expect(
      screen.getByRole('heading', { name: 'Heading' })
    ).toBeInTheDocument();
    expect(screen.getByText('Description copy')).toBeInTheDocument();
  });

  it('renders StatCard with and without a subtitle', () => {
    render(
      <>
        <StatCard label="Commits" value={123} sub="last year" />
        <StatCard label="Issues" value="4" />
      </>
    );
    expect(screen.getByText('Commits')).toBeInTheDocument();
    expect(screen.getByText('123')).toBeInTheDocument();
    expect(screen.getByText('last year')).toBeInTheDocument();
    expect(screen.getByText('Issues')).toBeInTheDocument();
  });
});
