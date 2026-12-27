import { afterEach, describe, expect, it, vi } from 'vitest';
import { isEnabled, onEnabledChanged, setEnabled } from '@/settings/storage';

type Listener = (
  changes: Record<string, { newValue?: unknown }>,
  areaName: string
) => void;

const storageApi = (options: { sync?: boolean; local?: boolean } = {}) => {
  const listeners: Listener[] = [];
  const removeListener = vi.fn((listener: Listener) => {
    const index = listeners.indexOf(listener);
    if (index >= 0) listeners.splice(index, 1);
  });
  const makeArea = () => ({
    get: vi.fn((_keys: unknown, cb: (items: Record<string, unknown>) => void) =>
      cb({ enabled: false })
    ),
    set: vi.fn((_items: Record<string, unknown>, cb?: () => void) => cb?.()),
  });
  const sync = options.sync === false ? undefined : makeArea();
  const local = options.local === false ? undefined : makeArea();
  return {
    api: {
      storage: {
        sync,
        local,
        onChanged: {
          addListener: vi.fn((listener: Listener) => listeners.push(listener)),
          removeListener,
        },
      },
    },
    listeners,
    removeListener,
    sync,
    local,
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('settings storage', () => {
  it('defaults to enabled when no extension storage exists', async () => {
    vi.stubGlobal('browser', undefined);
    vi.stubGlobal('chrome', undefined);

    await expect(isEnabled()).resolves.toBe(true);
    await expect(setEnabled(false)).resolves.toBeUndefined();
    expect(onEnabledChanged(() => undefined)()).toBeUndefined();
  });

  it('reads and writes enabled in sync storage', async () => {
    const harness = storageApi();
    vi.stubGlobal('browser', harness.api);

    await expect(isEnabled()).resolves.toBe(false);
    await setEnabled(true);

    expect(harness.sync?.get).toHaveBeenCalledWith(
      ['enabled'],
      expect.any(Function)
    );
    expect(harness.sync?.set).toHaveBeenCalledWith(
      { enabled: true },
      expect.any(Function)
    );
  });

  it('falls back to local storage and the chrome global', async () => {
    const harness = storageApi({ sync: false });
    vi.stubGlobal('browser', undefined);
    vi.stubGlobal('chrome', harness.api);

    await expect(isEnabled()).resolves.toBe(false);
    await setEnabled(false);

    expect(harness.local?.get).toHaveBeenCalled();
    expect(harness.local?.set).toHaveBeenCalledWith(
      { enabled: false },
      expect.any(Function)
    );
  });

  it('notifies enabled changes from the active storage area', () => {
    const harness = storageApi();
    vi.stubGlobal('browser', harness.api);
    const callback = vi.fn();

    const unsubscribe = onEnabledChanged(callback);
    expect(harness.listeners).toHaveLength(1);

    harness.listeners[0]({ enabled: { newValue: false } }, 'local');
    expect(callback).not.toHaveBeenCalled();

    harness.listeners[0]({ other: { newValue: false } }, 'sync');
    expect(callback).not.toHaveBeenCalled();

    harness.listeners[0]({ enabled: { newValue: false } }, 'sync');
    expect(callback).toHaveBeenCalledWith(false);

    harness.listeners[0]({ enabled: {} }, 'sync');
    expect(callback).toHaveBeenLastCalledWith(true);

    const listener = harness.listeners[0];
    unsubscribe();
    expect(harness.removeListener).toHaveBeenCalledWith(listener);
  });
});
