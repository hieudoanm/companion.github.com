import { describe, expect, it } from 'vitest';

import sitemap from '../sitemap';

const SITE_URL = 'https://hieudoanm.github.io/github.com/';

describe('sitemap', () => {
  it('lists the home, wrapped, and downloads routes', () => {
    const entries = sitemap();
    expect(entries).toHaveLength(3);
    expect(entries.map((e) => e.url)).toEqual([
      `${SITE_URL}`,
      `${SITE_URL}wrapped/`,
      `${SITE_URL}downloads/`,
    ]);
  });

  it('assigns priorities to all routes', () => {
    const [home, wrapped, downloads] = sitemap();
    expect(home.priority).toBe(1);
    expect(wrapped.priority).toBe(0.8);
    expect(downloads.priority).toBe(0.7);
    expect(home.changeFrequency).toBe('weekly');
    expect(wrapped.changeFrequency).toBe('monthly');
    expect(downloads.changeFrequency).toBe('monthly');
  });
});
