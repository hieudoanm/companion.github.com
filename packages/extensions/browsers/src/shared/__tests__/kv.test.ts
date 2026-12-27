import { afterEach, describe, expect, it, vi } from 'vitest';
import { kvGet, kvSet } from '@/shared/kv';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('kv storage', () => {
  it('resolves undefined without extension storage', async () => {
    vi.stubGlobal('browser', undefined);
    vi.stubGlobal('chrome', undefined);

    await expect(kvGet('missing')).resolves.toBeUndefined();
    await expect(kvSet('key', 'value')).resolves.toBeUndefined();
  });

  it('gets and sets values in local storage', async () => {
    const area = {
      get: vi.fn((_key: string, cb: (items: Record<string, unknown>) => void) =>
        cb({ key: { nested: true } })
      ),
      set: vi.fn((_items: Record<string, unknown>, cb?: () => void) => cb?.()),
    };
    vi.stubGlobal('browser', { storage: { local: area } });

    await expect(kvGet('key')).resolves.toEqual({ nested: true });
    await kvSet('key', 42);

    expect(area.get).toHaveBeenCalledWith('key', expect.any(Function));
    expect(area.set).toHaveBeenCalledWith({ key: 42 }, expect.any(Function));
  });
});
