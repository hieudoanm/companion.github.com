import type { ReactElement, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import Downloads from '../page';

const collectHrefs = (node: ReactNode, hrefs: string[] = []): string[] => {
  if (Array.isArray(node)) {
    for (const child of node) collectHrefs(child, hrefs);
    return hrefs;
  }
  if (node !== null && typeof node === 'object' && 'props' in node) {
    const element = node as ReactElement<{
      href?: string;
      children?: ReactNode;
    }>;
    if (element.props.href) hrefs.push(element.props.href);
    collectHrefs(element.props.children, hrefs);
  }
  return hrefs;
};

describe('downloads page', () => {
  const hrefs = collectHrefs(Downloads({}) as ReactElement);

  it('links the MV3 Chromium artifacts', () => {
    expect(hrefs).toContain(
      'https://github.com/hieudoanm/github.com/releases/latest/download/github-companion-v3.crx'
    );
    expect(hrefs).toContain(
      'https://github.com/hieudoanm/github.com/releases/latest/download/github-companion-v3.zip'
    );
  });

  it('links the MV2 Firefox artifacts', () => {
    expect(hrefs).toContain(
      'https://github.com/hieudoanm/github.com/releases/latest/download/github-companion-v2.xpi'
    );
    expect(hrefs).toContain(
      'https://github.com/hieudoanm/github.com/releases/latest/download/github-companion-v2.zip'
    );
  });

  it('links the extension source and latest release', () => {
    expect(hrefs).toContain(
      'https://github.com/hieudoanm/github.com/tree/master/packages/extensions/browsers'
    );
    expect(hrefs).toContain(
      'https://github.com/hieudoanm/github.com/releases/latest'
    );
  });
});
