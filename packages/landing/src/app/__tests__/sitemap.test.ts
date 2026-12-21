import { describe, expect, it } from 'vitest';

import sitemap from '../sitemap';

const SITE_URL = 'https://hieudoanm.github.io/companion.github.com/';

describe('sitemap', () => {
  it('lists the home, downloads, and docs routes', () => {
    const entries = sitemap();
    expect(entries).toHaveLength(3);
    expect(entries.map((e) => e.url)).toEqual([
      `${SITE_URL}`,
      `${SITE_URL}downloads/`,
      `${SITE_URL}docs/`,
    ]);
  });

  it('assigns priorities and frequencies to all routes', () => {
    const [home, downloads, docs] = sitemap();
    expect(home.priority).toBe(1);
    expect(downloads.priority).toBe(0.7);
    expect(docs.priority).toBe(0.6);
    expect(home.changeFrequency).toBe('weekly');
    expect(downloads.changeFrequency).toBe('monthly');
    expect(docs.changeFrequency).toBe('monthly');
  });
});
