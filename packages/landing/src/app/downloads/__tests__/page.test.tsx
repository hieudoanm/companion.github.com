import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import Downloads from '../page';

const html = renderToStaticMarkup(<Downloads />);

describe('downloads page', () => {
  it('links the CLI binaries for all platforms', () => {
    for (const asset of [
      'cli-github-aarch64-apple-darwin',
      'cli-github-x86_64-apple-darwin',
      'cli-github-x86_64-unknown-linux-gnu',
      'cli-github-x86_64-pc-windows-msvc.exe',
    ]) {
      expect(html).toContain(
        `https://github.com/hieudoanm/companion.github.com/releases/latest/download/${asset}`
      );
    }
  });

  it('links the MV3 Chromium artifacts', () => {
    expect(html).toContain('github-companion-v3.crx');
    expect(html).toContain('github-companion-v3.zip');
  });

  it('links the MV2 Firefox artifacts', () => {
    expect(html).toContain('github-companion-v2.xpi');
    expect(html).toContain('github-companion-v2.zip');
  });

  it('links the latest release', () => {
    expect(html).toContain(
      'https://github.com/hieudoanm/companion.github.com/releases/latest'
    );
  });

  it('shows separate CLI and Browsers Extensions sections', () => {
    expect(html).toContain('CLI');
    expect(html).toContain('Browsers Extensions');
  });
});
