import { describe, expect, it } from 'vitest';

import sitemap from '../sitemap';

const SITE_URL = 'https://hieudoanm.github.io/companion.github.com/';

describe('sitemap', () => {
  it('lists the home, app, downloads, and docs routes', () => {
    const entries = sitemap();
    expect(entries).toHaveLength(6);
    expect(entries.map((e) => e.url)).toEqual([
      `${SITE_URL}`,
      `${SITE_URL}apps/wrapped/`,
      `${SITE_URL}apps/dashboard/`,
      `${SITE_URL}apps/following/`,
      `${SITE_URL}downloads/`,
      `${SITE_URL}docs/`,
    ]);
  });

  it('assigns priorities to all routes', () => {
    const [home, wrapped, dashboard, following, downloads, docs] = sitemap();
    expect(home.priority).toBe(1);
    expect(wrapped.priority).toBe(0.8);
    expect(dashboard.priority).toBe(0.7);
    expect(following.priority).toBe(0.6);
    expect(downloads.priority).toBe(0.7);
    expect(docs.priority).toBe(0.6);
    expect(home.changeFrequency).toBe('weekly');
    expect(wrapped.changeFrequency).toBe('monthly');
    expect(dashboard.changeFrequency).toBe('monthly');
    expect(following.changeFrequency).toBe('monthly');
    expect(downloads.changeFrequency).toBe('monthly');
    expect(docs.changeFrequency).toBe('monthly');
  });
});
