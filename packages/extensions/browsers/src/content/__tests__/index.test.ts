import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/floating-widget/widget', () => ({
  mountFloatingWidget: vi.fn(),
}));

vi.mock('@/settings/storage', () => ({
  isEnabled: vi.fn(),
  onEnabledChanged: vi.fn(),
  setEnabled: vi.fn(),
}));

vi.mock('@/shared/kv', () => ({
  kvGet: vi.fn(),
  kvSet: vi.fn(),
}));

type EnabledListener = (enabled: boolean) => void;
type MockFn = ReturnType<typeof vi.fn>;

const flush = async (rounds = 4): Promise<void> => {
  for (let index = 0; index < rounds; index += 1) {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  }
};

const response = (
  workflowRuns: unknown[] = [],
  options: { ok?: boolean; status?: number; etag?: string | null } = {}
): Response =>
  ({
    status: options.status ?? 200,
    ok: options.ok ?? true,
    json: async () => ({ workflow_runs: workflowRuns }),
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'etag' ? (options.etag ?? null) : null,
    },
  }) as unknown as Response;

const setupContent = async (
  options: {
    enabled?: boolean;
    path?: string;
    href?: string;
    cached?: unknown;
  } = {}
): Promise<{
  content: typeof import('@/content/index');
  controller: {
    setStatus: MockFn;
    unmount: MockFn;
    updateSettings: MockFn;
  };
  enabledListener: EnabledListener | undefined;
  fetchMock: MockFn;
  kvGet: MockFn;
  kvSet: MockFn;
  mountFloatingWidget: MockFn;
  onEnabledChanged: MockFn;
  setEnabled: MockFn;
}> => {
  vi.resetModules();
  document.body.innerHTML = '';
  if (options.href) {
    vi.stubGlobal('location', new URL(options.href));
  } else {
    window.history.pushState({}, '', options.path ?? '/');
  }

  const controller = {
    setStatus: vi.fn(),
    unmount: vi.fn(),
    updateSettings: vi.fn(),
  };
  const widgetModule = await import('@/features/floating-widget/widget');
  const mountFloatingWidget =
    widgetModule.mountFloatingWidget as unknown as MockFn;
  mountFloatingWidget.mockReset();
  mountFloatingWidget.mockReturnValue(controller);

  const settings = await import('@/settings/storage');
  const isEnabled = settings.isEnabled as unknown as MockFn;
  const setEnabled = settings.setEnabled as unknown as MockFn;
  const onEnabledChanged = settings.onEnabledChanged as unknown as MockFn;
  isEnabled.mockReset();
  isEnabled.mockResolvedValue(options.enabled ?? true);
  setEnabled.mockReset();
  setEnabled.mockResolvedValue(undefined);
  let enabledListener: EnabledListener | undefined;
  onEnabledChanged.mockReset();
  onEnabledChanged.mockImplementation((listener: EnabledListener) => {
    enabledListener = listener;
    return vi.fn();
  });

  const kv = await import('@/shared/kv');
  const kvGet = kv.kvGet as unknown as MockFn;
  const kvSet = kv.kvSet as unknown as MockFn;
  kvGet.mockReset();
  kvGet.mockImplementation(() => Promise.resolve(options.cached));
  kvSet.mockReset();
  kvSet.mockResolvedValue(undefined);

  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  document.addEventListener('click', preventTestNavigation);

  const content = await import('@/content/index');
  await flush();

  return {
    content,
    controller,
    enabledListener,
    fetchMock,
    kvGet,
    kvSet,
    mountFloatingWidget,
    onEnabledChanged,
    setEnabled,
  };
};

const renderRepoPage = (): void => {
  document.body.innerHTML = `
    <div id="repository-container-header">
      <span class="Label">Public</span>
    </div>
    <button id="ref-picker-repos-header-ref-selector">master</button>`;
};

const renderProfilePage = (): void => {
  document.body.innerHTML = `
    <a href="/hieudoanm/companion.github.com">companion.github.com</a>
    <a href="/hieudoanm/another_repo">another_repo</a>
    <a href="/other/repo">other</a>`;
};

const preventTestNavigation = (event: Event): void => {
  event.preventDefault();
};

const clickFirstAnchor = (selector = 'a'): void => {
  document
    .querySelector(selector)
    ?.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
    );
};

afterEach(() => {
  vi.useRealTimers();
  document.removeEventListener('click', preventTestNavigation);
  document.body.innerHTML = '';
  window.history.pushState({}, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('content entrypoint', () => {
  it('mounts the floating widget even when disabled and skips enhancements', async () => {
    const harness = await setupContent({
      enabled: false,
      href: 'https://github.com/hieudoanm/companion.github.com',
    });
    renderRepoPage();
    document.body.insertAdjacentHTML(
      'beforeend',
      '<a href="https://github.com/hieudoanm/companion.github.com">repo</a>'
    );
    const open = vi.spyOn(window, 'open').mockReturnValue(null);

    clickFirstAnchor('a[href^="https://github.com"]');
    await flush();

    expect(harness.mountFloatingWidget).toHaveBeenCalledWith(
      { updateSetting: expect.any(Function) },
      { enabled: false }
    );
    expect(open).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain('Repositories');
  });

  it('opens plain GitHub-link clicks in a new tab on external sites without mounting the widget', async () => {
    const harness = await setupContent({ href: 'https://example.com/article' });
    document.body.innerHTML =
      '<a href="https://github.com/hieudoanm/companion.github.com"><span>repo</span></a>';
    const open = vi.spyOn(window, 'open').mockReturnValue(null);

    document
      .querySelector('span')
      ?.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
      );

    expect(open).toHaveBeenCalledWith(
      'https://github.com/hieudoanm/companion.github.com',
      '_blank',
      'noopener,noreferrer'
    );
    expect(harness.mountFloatingWidget).not.toHaveBeenCalled();
  });

  it.each([
    'https://github.com/hieudoanm/companion.github.com',
    'https://gist.github.com/hieudoanm/abc123',
    'https://hieudoanm.github.io/companion.github.com/',
    'https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/README.md',
  ])('mounts the floating widget on %s', async (href) => {
    const harness = await setupContent({ href });

    expect(harness.mountFloatingWidget).toHaveBeenCalledWith(
      { updateSetting: expect.any(Function) },
      { enabled: true }
    );
  });

  it('does not mount the widget or apply enhancements on unrelated sites', async () => {
    const harness = await setupContent({
      href: 'https://example.com/hieudoanm/companion.github.com?tab=repositories',
    });
    renderRepoPage();
    document.body.insertAdjacentHTML(
      'beforeend',
      '<a href="/hieudoanm/companion.github.com">companion.github.com</a>'
    );

    window.dispatchEvent(new Event('pageshow'));
    document.dispatchEvent(new Event('turbo:load'));
    await flush();

    expect(harness.mountFloatingWidget).not.toHaveBeenCalled();
    expect(document.querySelector('[data-ghc-repo-tools]')).toBeNull();
    expect(document.querySelector('[data-ghc-ci-wrap]')).toBeNull();
    expect(harness.fetchMock).not.toHaveBeenCalled();
  });

  it('keeps GitHub-internal navigation in the same tab', async () => {
    await setupContent({
      href: 'https://github.com/hieudoanm/companion.github.com',
    });
    document.body.innerHTML =
      '<a href="https://github.com/hieudoanm/another-repo">repo</a>';
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    let preventedAfterExtensionListener: boolean | null = null;
    const captureObserver = (event: Event): void => {
      preventedAfterExtensionListener = event.defaultPrevented;
    };
    document.addEventListener('click', captureObserver, true);

    clickFirstAnchor();

    expect(open).not.toHaveBeenCalled();
    expect(preventedAfterExtensionListener).toBe(false);
    document.removeEventListener('click', captureObserver, true);
  });

  it('leaves modifier, non-GitHub, target-blank, and non-element clicks alone', async () => {
    await setupContent({ href: 'https://example.com/article' });
    document.body.innerHTML = `
      <a id="plain" href="https://github.com/hieudoanm/companion.github.com">repo</a>
      <a id="blank" target="_blank" href="https://github.com/hieudoanm/companion.github.com">blank</a>
      <a id="external" href="https://example.com">external</a>`;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);

    for (const event of [
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        ctrlKey: true,
      }),
      new MouseEvent('click', { bubbles: true, button: 1 }),
    ]) {
      document.getElementById('plain')?.dispatchEvent(event);
    }
    document
      .getElementById('blank')
      ?.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true })
      );
    document
      .getElementById('external')
      ?.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true })
      );
    document.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(open).not.toHaveBeenCalled();
  });

  it('injects repository tools and updates the CI pill from workflow runs', async () => {
    const harness = await setupContent({
      href: 'https://github.com/hieudoanm/companion.github.com',
    });
    renderRepoPage();
    harness.fetchMock.mockResolvedValue(
      response([
        {
          status: 'completed',
          conclusion: 'success',
          head_branch: 'master',
        },
      ])
    );

    document.dispatchEvent(new Event('turbo:load'));
    await flush();

    expect(document.body.textContent).toContain('Repositories');
    expect(document.body.textContent).toContain('CI passing');
    expect(harness.fetchMock).toHaveBeenCalledWith(
      'https://api.github.com/repos/hieudoanm/companion.github.com/actions/runs?per_page=30',
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: 'application/vnd.github+json',
        }),
      })
    );
  });

  it('uses a fresh cached CI state without fetching', async () => {
    const harness = await setupContent({
      href: 'https://github.com/hieudoanm/companion.github.com',
      cached: { ts: Date.now(), state: 'passing', failed: false },
    });
    renderRepoPage();

    document.dispatchEvent(new Event('turbo:load'));
    await flush();

    expect(harness.fetchMock).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('CI passing');
  });

  it('injects CI pills into profile repository lists', async () => {
    const harness = await setupContent({
      href: 'https://github.com/hieudoanm?tab=repositories',
    });
    renderProfilePage();
    harness.fetchMock.mockResolvedValue(
      response([
        {
          status: 'completed',
          conclusion: 'failure',
          head_branch: 'master',
        },
      ])
    );

    window.dispatchEvent(new Event('pageshow'));
    await flush();

    expect(document.body.textContent).toContain('CI failing');
    expect(
      document.querySelectorAll('[data-ghc-ci-wrap]').length
    ).toBeGreaterThanOrEqual(2);
    expect(harness.fetchMock).toHaveBeenCalled();
  });

  it('widget toggle persists and applies disabled and enabled states', async () => {
    const harness = await setupContent({
      href: 'https://github.com/hieudoanm/companion.github.com',
      cached: { ts: Date.now(), state: 'passing' },
    });
    renderRepoPage();
    document.dispatchEvent(new Event('turbo:load'));
    await flush();
    expect(document.querySelector('[data-ghc-repo-tools]')).not.toBeNull();

    const actions = harness.mountFloatingWidget.mock.calls[0][0] as {
      updateSetting: (key: 'enabled', value: boolean) => void;
    };
    actions.updateSetting('enabled', false);

    expect(harness.setEnabled).toHaveBeenCalledWith(false);
    expect(harness.controller.updateSettings).toHaveBeenCalledWith({
      enabled: false,
    });
    expect(harness.controller.setStatus).toHaveBeenCalledWith(
      'Disabled — links behave normally.'
    );
    expect(document.querySelector('[data-ghc-repo-tools]')).toBeNull();

    actions.updateSetting('enabled', true);
    await flush();

    expect(harness.setEnabled).toHaveBeenCalledWith(true);
    expect(harness.controller.setStatus).toHaveBeenCalledWith(
      'GitHub links open in new tabs; repo badges on.'
    );
    expect(document.querySelector('[data-ghc-repo-tools]')).not.toBeNull();
  });

  it('syncs enabled state changes from extension storage', async () => {
    const harness = await setupContent({
      enabled: true,
      href: 'https://github.com/hieudoanm/companion.github.com',
    });

    harness.enabledListener?.(false);
    expect(harness.controller.updateSettings).toHaveBeenCalledWith({
      enabled: false,
    });
    expect(harness.controller.setStatus).toHaveBeenCalledWith(
      'Disabled — links behave normally.'
    );

    harness.enabledListener?.(true);
    expect(harness.controller.setStatus).toHaveBeenCalledWith(
      'GitHub links open in new tabs; repo badges on.'
    );
  });
});

describe('fetchCiState', () => {
  const ref = { owner: 'hieudoanm', name: 'companion.github.com' };

  it('returns a fresh cached state without a network request', async () => {
    const harness = await setupContent({
      cached: { ts: Date.now(), state: 'running' },
    });

    await expect(harness.content.fetchCiState(ref)).resolves.toBe('running');
    expect(harness.fetchMock).not.toHaveBeenCalled();
  });

  it('sends the cached etag and reuses the cached state on 304', async () => {
    const harness = await setupContent({
      cached: {
        ts: 1,
        state: 'passing',
        etag: 'cached-etag',
        failed: false,
      },
    });
    harness.fetchMock.mockResolvedValue(
      response([], { status: 304, ok: false })
    );

    await expect(harness.content.fetchCiState(ref, 'master')).resolves.toBe(
      'passing'
    );

    expect(harness.fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({ 'If-None-Match': 'cached-etag' }),
      })
    );
    expect(harness.kvSet).toHaveBeenCalledWith(
      'ci:hieudoanm/companion.github.com:master',
      expect.objectContaining({ failed: false, ts: expect.any(Number) })
    );
  });

  it('maps successful responses and caches the resulting state', async () => {
    const harness = await setupContent({ cached: undefined });
    harness.fetchMock.mockResolvedValue(
      response(
        [
          {
            status: 'completed',
            conclusion: 'failure',
            head_branch: 'master',
          },
        ],
        { etag: 'new-etag' }
      )
    );

    await expect(harness.content.fetchCiState(ref, 'master')).resolves.toBe(
      'failing'
    );
    expect(harness.kvSet).toHaveBeenCalledWith(
      'ci:hieudoanm/companion.github.com:master',
      expect.objectContaining({
        state: 'failing',
        etag: 'new-etag',
        failed: false,
      })
    );
  });

  it('uses none when the workflow run list is empty', async () => {
    const harness = await setupContent();
    harness.fetchMock.mockResolvedValue(response([]));

    await expect(harness.content.fetchCiState(ref)).resolves.toBe('none');
  });

  it('caches unknown for HTTP and network failures', async () => {
    const harness = await setupContent();
    harness.fetchMock.mockResolvedValueOnce(
      response([], { ok: false, status: 500 })
    );

    await expect(harness.content.fetchCiState(ref)).resolves.toBe('unknown');
    expect(harness.kvSet).toHaveBeenCalledWith(
      'ci:hieudoanm/companion.github.com',
      expect.objectContaining({ state: 'unknown', failed: true })
    );

    harness.fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(harness.content.fetchCiState(ref)).resolves.toBe('unknown');
  });
});
