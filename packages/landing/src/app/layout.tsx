import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { FC, ReactNode } from 'react';
import Footer from '@/components/molecules/Footer';
import Navbar from '@/components/molecules/Navbar';
import './globals.css';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('githubcompanion-theme');if(!t){t='githubcompanion-dark';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

const inter = Inter({ subsets: ['latin'] });

const GITHUB = 'https://github.com/hieudoanm/companion.github.com';
const BASE =
  process.env.NODE_ENV === 'production' ? '/companion.github.com' : '';
// next/image with unoptimized does not apply basePath — mirror next.config.ts.
const LOGO =
  process.env.NODE_ENV === 'production'
    ? '/companion.github.com/logo.svg'
    : '/logo.svg';

const NAV_GROUPS = [
  {
    label: 'Apps',
    items: [
      { label: 'Wrapped', href: '/apps/wrapped/' },
      { label: 'Dashboard', href: '/apps/dashboard/' },
      { label: 'My Following', href: '/apps/following/' },
    ],
  },
];

const NAV_LINKS = [
  { label: 'Downloads', href: '/downloads/' },
  { label: 'Docs', href: '/docs/' },
];

const DESCRIPTION =
  'GitHub Companion — a free, open-source browser extension that opens github.com links in a new tab on any site. Manifest V2 (Firefox) and V3 (Chromium) builds.';

export const metadata: Metadata = {
  metadataBase: new URL('https://hieudoanm.github.io/companion.github.com/'),
  title: {
    default: 'companion.github.com — GitHub Companion',
    template: '%s — companion.github.com',
  },
  description: DESCRIPTION,
  keywords: [
    'github',
    'github.com',
    'new tab',
    'browser extension',
    'open links in new tab',
    'manifest v3',
  ],
  authors: [{ name: 'Hieu Doan', url: 'https://hieudoanm.github.io' }],
  category: 'personal',
  openGraph: {
    siteName: 'companion.github.com',
    type: 'website',
    title: 'companion.github.com — GitHub Companion',
    description: DESCRIPTION,
    url: 'https://hieudoanm.github.io/companion.github.com/',
    images: ['/og.png'],
  },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
  icons: {
    icon: [
      { url: `${BASE}/favicon.ico`, sizes: 'any' },
      { url: `${BASE}/favicon.svg`, type: 'image/svg+xml' },
    ],
  },
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'companion.github.com',
      url: 'https://hieudoanm.github.io/companion.github.com/',
      description: DESCRIPTION,
    },
    {
      '@type': 'WebApplication',
      name: 'GitHub Companion',
      applicationCategory: 'BrowserApplication',
      operatingSystem: 'Chrome, Edge, Firefox',
      description:
        'Open-source browser extension that opens github.com links in a new tab on any site.',
      codeRepository: 'https://github.com/hieudoanm/companion.github.com',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  ],
};

interface RootLayoutProps {
  children: ReactNode;
}

const RootLayout: FC<RootLayoutProps> = ({ children }) => (
  <html
    lang="en"
    data-theme="githubcompanion-dark"
    suppressHydrationWarning
    className={`scroll-smooth antialiased motion-reduce:scroll-auto ${inter.className}`}>
    <body className="bg-base-100 text-base-content m-0 flex min-h-dvh flex-col leading-relaxed">
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Navbar
        name="companion.github.com"
        logoSrc={LOGO}
        links={NAV_LINKS}
        groups={NAV_GROUPS}
        githubUrl={GITHUB}
      />
      {children}
      <Footer
        name="companion.github.com"
        tagline="GitHub Companion · MIT licensed"
        githubUrl={GITHUB}
      />
    </body>
  </html>
);

export default RootLayout;
