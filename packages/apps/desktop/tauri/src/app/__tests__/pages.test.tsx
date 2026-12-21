import { render, screen } from '@testing-library/react';
import type { AnchorHTMLAttributes, ImgHTMLAttributes, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import RootLayout, { metadata } from '@/app/layout';
import HomePage from '@/app/page';
import WrappedPage, {
  metadata as wrappedMetadata,
} from '@/app/apps/wrapped/page';

vi.mock('next/font/google', () => ({
  Inter: () => ({ className: 'inter-test-class' }),
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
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
vi.mock('@/components/GitHubGate', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/WrappedApp', () => ({
  default: () => <div>wrapped app mock</div>,
}));

describe('HomePage', () => {
  it('renders product positioning and all app cards', () => {
    render(<HomePage />);
    expect(
      screen.getByRole('heading', {
        name: 'Your GitHub workspace, local-first',
      })
    ).toBeInTheDocument();
    for (const [name, href] of [
      ['Dashboard', '/apps/dashboard/'],
      ['GitHub Wrapped', '/apps/wrapped/'],
      ['My Following', '/apps/following/'],
    ] as const) {
      expect(
        screen.getByRole('link', { name: new RegExp(name) })
      ).toHaveAttribute('href', href);
    }
    expect(screen.getByText('Token stays on this device')).toBeInTheDocument();
  });
});

describe('RootLayout', () => {
  it('renders metadata, theme script, navigation, and children', () => {
    render(
      <RootLayout>
        <main>layout child</main>
      </RootLayout>
    );
    expect(metadata.title).toEqual({
      default: 'GitHub Companion Apps',
      template: '%s — GitHub Companion Apps',
    });
    expect(screen.getByText('layout child')).toBeInTheDocument();
    expect(screen.getByText('GitHub Companion')).toBeInTheDocument();
    expect(document.querySelector('script')).toHaveTextContent(
      'githubcompanion-theme'
    );
  });
});

describe('WrappedPage', () => {
  it('exports metadata and composes the gated wrapped app', () => {
    render(<WrappedPage />);
    expect(wrappedMetadata.title).toBe('GitHub Wrapped');
    expect(screen.getByText('wrapped app mock')).toBeInTheDocument();
  });
});
