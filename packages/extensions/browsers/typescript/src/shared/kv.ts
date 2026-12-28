import { extensionApi, storageGet, storageSet } from '@/shared/extension-api';

const area = () => extensionApi().storage?.local;

export const kvGet = async (key: string): Promise<unknown> => {
  const store = area();
  if (!store) {
    return undefined;
  }
  const items = await storageGet(store, key);
  return items[key];
};

export const kvSet = async (key: string, value: unknown): Promise<void> => {
  const store = area();
  if (!store) {
    return;
  }
  await storageSet(store, { [key]: value });
};
