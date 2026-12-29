import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { FC, ReactNode } from 'react';
import AppNav from '@/components/AppNav';
import './globals.css';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('githubcompanion-theme');if(!t){t='githubcompanion-light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: {
    default: 'GitHub Companion Apps',
    template: '%s — GitHub Companion Apps',
  },
  description:
    'GitHub Companion desktop apps for repository dashboards, pull requests, issues, GitHub Wrapped, and following lists.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
  },
};

interface RootLayoutProps {
  children: ReactNode;
}

const RootLayout: FC<RootLayoutProps> = ({ children }) => (
  <html
    lang="en"
    data-theme="githubcompanion-light"
    suppressHydrationWarning
    className={`scroll-smooth antialiased motion-reduce:scroll-auto ${inter.className}`}>
    <body
      suppressHydrationWarning
      className="bg-base-100 text-base-content m-0 flex min-h-dvh flex-col leading-relaxed">
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      <AppNav />
      {children}
    </body>
  </html>
);

export default RootLayout;
