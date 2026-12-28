export type StorageArea = {
  get: (
    keys: string | string[],
    cb?: (items: Record<string, unknown>) => void
  ) => Promise<Record<string, unknown>> | void;
  set: (
    items: Record<string, unknown>,
    cb?: () => void
  ) => Promise<void> | void;
};

export type ExtensionApi = {
  storage?: {
    sync?: StorageArea;
    local?: StorageArea;
  };
};

export const extensionApi = (): ExtensionApi => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = globalThis as any;
  return (g.browser ?? g.chrome ?? {}) as ExtensionApi;
};

const isThenable = <T>(value: unknown): value is Promise<T> =>
  typeof (value as Promise<T> | undefined)?.then === 'function';

// Firefox's browser.* storage API returns promises, while Chrome's callback
// API returns undefined. Invoke both shapes and settle on whichever responds.
export const storageGet = (
  store: StorageArea,
  keys: string | string[]
): Promise<Record<string, unknown>> =>
  new Promise((resolve) => {
    let settled = false;
    const done = (items: Record<string, unknown> = {}): void => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(items);
    };
    try {
      const result = store.get(keys, done);
      if (isThenable<Record<string, unknown>>(result)) {
        void result.then(done, () => done({}));
      }
    } catch {
      done({});
    }
  });

export const storageSet = (
  store: StorageArea,
  items: Record<string, unknown>
): Promise<void> =>
  new Promise((resolve) => {
    let settled = false;
    const done = (): void => {
      if (settled) {
        return;
      }
      settled = true;
      resolve();
    };
    try {
      const result = store.set(items, done);
      if (isThenable<void>(result)) {
        void result.then(done, done);
      }
    } catch {
      done();
    }
  });
