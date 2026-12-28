import { afterEach, describe, expect, it, vi } from 'vitest';
import { extensionApi, storageGet, storageSet } from '@/shared/extension-api';
import type { StorageArea } from '@/shared/extension-api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('extension api storage compatibility', () => {
  it('prefers the browser namespace over chrome', () => {
    const browser = { storage: { local: {} } };
    const chrome = { storage: { local: { ignored: true } } };
    vi.stubGlobal('browser', browser);
    vi.stubGlobal('chrome', chrome);

    expect(extensionApi()).toBe(browser);
  });

  it('resolves promise-based storage reads', async () => {
    const store: StorageArea = {
      get: vi.fn(() => Promise.resolve({ key: 'promise-value' })),
      set: vi.fn(),
    };

    await expect(storageGet(store, 'key')).resolves.toEqual({
      key: 'promise-value',
    });
    expect(store.get).toHaveBeenCalledWith('key', expect.any(Function));
  });

  it('resolves callback-based storage reads', async () => {
    const store: StorageArea = {
      get: vi.fn((_keys, callback) => callback?.({ key: 'callback-value' })),
      set: vi.fn(),
    };

    await expect(storageGet(store, 'key')).resolves.toEqual({
      key: 'callback-value',
    });
  });

  it('settles rejected storage reads to an empty object', async () => {
    const store: StorageArea = {
      get: vi.fn(() => Promise.reject(new Error('denied'))),
      set: vi.fn(),
    };

    await expect(storageGet(store, 'key')).resolves.toEqual({});
  });

  it('resolves promise-based and callback-based writes once', async () => {
    const promiseStore: StorageArea = {
      get: vi.fn(),
      set: vi.fn(() => Promise.resolve()),
    };
    const callbackStore: StorageArea = {
      get: vi.fn(),
      set: vi.fn((_items, callback) => callback?.()),
    };

    await expect(storageSet(promiseStore, { key: 1 })).resolves.toBeUndefined();
    await expect(
      storageSet(callbackStore, { key: 1 })
    ).resolves.toBeUndefined();
  });

  it('ignores duplicate fulfillment when callback and promise both respond', async () => {
    const store: StorageArea = {
      get: vi.fn((_keys, callback) => {
        callback?.({ key: 'first' });
        return Promise.resolve({ key: 'second' });
      }),
      set: vi.fn((_items, callback) => {
        callback?.();
        return Promise.resolve();
      }),
    };

    await expect(storageGet(store, 'key')).resolves.toEqual({ key: 'first' });
    await expect(storageSet(store, { key: 1 })).resolves.toBeUndefined();
  });

  it('settles synchronous storage failures without hanging', async () => {
    const store: StorageArea = {
      get: vi.fn(() => {
        throw new Error('unavailable');
      }),
      set: vi.fn(() => {
        throw new Error('unavailable');
      }),
    };

    await expect(storageGet(store, 'key')).resolves.toEqual({});
    await expect(storageSet(store, { key: 1 })).resolves.toBeUndefined();
  });

  it('settles rejected storage writes without hanging', async () => {
    const store: StorageArea = {
      get: vi.fn(),
      set: vi.fn(() => Promise.reject(new Error('denied'))),
    };

    await expect(storageSet(store, { key: 1 })).resolves.toBeUndefined();
  });
});
