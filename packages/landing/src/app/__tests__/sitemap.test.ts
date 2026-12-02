import { describe, expect, it } from 'vitest';

import sitemap from '../sitemap';

const SITE_URL = 'https://hieudoanm.github.io/github.com/';

describe('sitemap', () => {
  it('lists the home and downloads routes', () => {
    const entries = sitemap();
    expect(entries).toHaveLength(2);
    expect(entries.map((e) => e.url)).toEqual([
      `${SITE_URL}`,
      `${SITE_URL}downloads/`,
    ]);
  });

  it('assigns priorities to both routes', () => {
    const [home, downloads] = sitemap();
    expect(home.priority).toBe(1);
    expect(downloads.priority).toBe(0.8);
    expect(home.changeFrequency).toBe('weekly');
    expect(downloads.changeFrequency).toBe('monthly');
  });
});
