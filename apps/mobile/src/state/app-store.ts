import { createDevelopmentIdentity, type LocalIdentityProfile } from '@mesh/core';
import * as Crypto from 'expo-crypto';
import { create } from 'zustand';

import { loadIdentityProfile, saveIdentityProfile } from '../services/identity-storage';

type HydrationState = 'idle' | 'loading' | 'ready';

interface AppState {
  readonly identity: LocalIdentityProfile | undefined;
  readonly hydration: HydrationState;
  readonly storageError: string | undefined;
  hydrate(): Promise<void>;
  createIdentity(displayName: string): Promise<LocalIdentityProfile>;
}

export const useAppStore = create<AppState>((set, get) => ({
  identity: undefined,
  hydration: 'idle',
  storageError: undefined,
  async hydrate() {
    if (get().hydration !== 'idle') return;
    set({ hydration: 'loading', storageError: undefined });
    try {
      const identity = await loadIdentityProfile();
      set({
        hydration: 'ready',
        identity,
        storageError: undefined,
      });
    } catch (reason) {
      set({
        hydration: 'ready',
        storageError:
          reason instanceof Error ? reason.message : 'Unable to read the local identity profile',
      });
    }
  },
  async createIdentity(displayName) {
    const identity = createDevelopmentIdentity(
      { displayName },
      { nextId: () => Crypto.randomUUID() },
      Date.now,
    );
    await saveIdentityProfile(identity);
    set({ identity, hydration: 'ready', storageError: undefined });
    return identity;
  },
}));
