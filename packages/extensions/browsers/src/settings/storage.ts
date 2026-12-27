import { extensionApi, storageGet, storageSet } from '@/shared/extension-api';
import type { StorageArea } from '@/shared/extension-api';

type StorageChange = { newValue?: unknown };
type StorageChangedEvent = {
  addListener: (
    cb: (changes: Record<string, StorageChange>, areaName: string) => void
  ) => void;
  removeListener?: (
    cb: (changes: Record<string, StorageChange>, areaName: string) => void
  ) => void;
};

type SettingsApi = {
  storage?: {
    sync?: StorageArea;
    local?: StorageArea;
    onChanged?: StorageChangedEvent;
  };
};

const api = (): SettingsApi => extensionApi() as SettingsApi;

const syncFirst = (): 'sync' | 'local' =>
  api().storage?.sync ? 'sync' : 'local';

const area = (): StorageArea | undefined => api().storage?.[syncFirst()];

export const isEnabled = async (): Promise<boolean> => {
  const store = area();
  if (!store) {
    return true;
  }
  const items = await storageGet(store, ['enabled']);
  return items.enabled !== false;
};

export const setEnabled = async (value: boolean): Promise<void> => {
  const store = area();
  if (!store) {
    return;
  }
  await storageSet(store, { enabled: value });
};

export const onEnabledChanged = (
  callback: (enabled: boolean) => void
): (() => void) => {
  const events = api().storage?.onChanged;
  if (!events) {
    return () => undefined;
  }
  const watchedArea = syncFirst();
  const listener = (
    changes: Record<string, StorageChange>,
    areaName: string
  ): void => {
    if (areaName !== watchedArea || !('enabled' in changes)) {
      return;
    }
    callback(changes.enabled?.newValue !== false);
  };
  events.addListener(listener);
  return () => events.removeListener?.(listener);
};
