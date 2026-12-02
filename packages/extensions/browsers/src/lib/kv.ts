type StorageArea = {
  get: (key: string, cb: (items: Record<string, unknown>) => void) => void;
  set: (items: Record<string, unknown>, cb?: () => void) => void;
};

type ExtensionApi = { storage?: { local?: StorageArea } };

const api = (): ExtensionApi => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = globalThis as any;
  return (g.browser ?? g.chrome ?? {}) as ExtensionApi;
};

const area = (): StorageArea | undefined => api().storage?.local;

export const kvGet = (key: string): Promise<unknown> =>
  new Promise((resolve) => {
    const store = area();
    if (!store) {
      resolve(undefined);
      return;
    }
    store.get(key, (items) => resolve(items[key]));
  });

export const kvSet = (key: string, value: unknown): Promise<void> =>
  new Promise((resolve) => {
    const store = area();
    if (!store) {
      resolve();
      return;
    }
    store.set({ [key]: value }, () => resolve());
  });
