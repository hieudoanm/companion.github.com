type StorageArea = {
  get: (
    keys: string | string[],
    cb: (items: Record<string, unknown>) => void
  ) => void;
  set: (items: Record<string, unknown>, cb?: () => void) => void;
};

type ExtensionApi = { storage?: { sync?: StorageArea; local?: StorageArea } };

const api = (): ExtensionApi => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = globalThis as any;
  return (g.browser ?? g.chrome ?? {}) as ExtensionApi;
};

const area = (): StorageArea | undefined =>
  api().storage?.sync ?? api().storage?.local;

export const isEnabled = (): Promise<boolean> =>
  new Promise((resolve) => {
    const store = area();
    if (!store) {
      resolve(true);
      return;
    }
    store.get(['enabled'], (items) => resolve(items.enabled !== false));
  });

export const setEnabled = (value: boolean): Promise<void> =>
  new Promise((resolve) => {
    const store = area();
    if (!store) {
      resolve();
      return;
    }
    store.set({ enabled: value }, () => resolve());
  });
